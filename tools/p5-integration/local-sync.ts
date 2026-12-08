import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { EncryptedItem } from '../../apps/ecosystem/src/vault/crypto';
import type { PutResult, ServerItem, SyncServer } from '../../apps/ecosystem/src/vault/sync';

const hosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const pageSize = 1000;
const localClients = new WeakSet<SupabaseClient>();

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ongeldig antwoord van lokale P-5-server.');
  return value as Record<string, unknown>;
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function serverItem(value: unknown, snakeCase: boolean): ServerItem {
  const row = object(value);
  const itemId = snakeCase ? row.item_id : row.itemId;
  if (typeof row.module !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(row.module) ||
      typeof itemId !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(itemId) ||
      !positive(row.version) || !positive(row.seq) ||
      typeof row.iv !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(row.iv) ||
      typeof row.ciphertext !== 'string' || row.ciphertext.length < 1 || row.ciphertext.length > 2000000 ||
      typeof row.deleted !== 'boolean') {
    throw new Error('Ongeldig record van lokale P-5-server.');
  }
  return { module: row.module, itemId, version: row.version, seq: row.seq, iv: row.iv, ciphertext: row.ciphertext, deleted: row.deleted };
}

export function localSyncClient(url: string, key: string): SupabaseClient {
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'http:' || !hosts.has(endpoint.hostname) || endpoint.username || endpoint.password ||
      endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new Error('De P-6-synctest staat uitsluitend een lokaal HTTP-loopbackendpoint toe.');
  }
  if (!key) throw new Error('De lokale publishable key ontbreekt.');
  const client = createClient(endpoint.origin, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false }
  });
  localClients.add(client);
  return client;
}

/** Alleen voor synthetische tests; niet importeren in de app of gebruiken met productiegegevens. */
export class LocalSupabaseSync implements SyncServer {
  constructor(private readonly client: SupabaseClient, private readonly userId: string) {
    if (!localClients.has(client)) throw new Error('Gebruik uitsluitend een lokale synctestclient.');
  }

  private async checkSession(): Promise<void> {
    const user = await this.client.auth.getUser();
    if (user.error || user.data.user?.id !== this.userId) throw new Error('Lokale testsessie ontbreekt of hoort bij een andere gebruiker.');
    const assurance = await this.client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.error || assurance.data.currentLevel !== 'aal2') throw new Error('Lokale P-6-synctest vereist een aal2-sessie.');
  }

  async pull(since: number): Promise<{ items: ServerItem[]; cursor: number }> {
    if (!Number.isSafeInteger(since) || since < 0) throw new Error('Ongeldig syncvolgnummer.');
    await this.checkSession();
    const items: ServerItem[] = [];
    let cursor = since;
    for (;;) {
      const { data, error } = await this.client.schema('pe').from('items')
        .select('module,item_id,version,iv,ciphertext,deleted,seq')
        .gt('seq', cursor).order('seq', { ascending: true }).limit(pageSize);
      if (error || !Array.isArray(data)) throw new Error('Ophalen bij lokale P-5-server mislukt.');
      if (data.length === 0) break;
      for (const raw of data) {
        const item = serverItem(raw, true);
        if (item.seq <= cursor) throw new Error('Ongeldige volgorde van lokale P-5-server.');
        cursor = item.seq;
        items.push(item);
      }
    }
    await this.checkSession();
    return { items, cursor };
  }

  async put(item: EncryptedItem, expectedVersion: number): Promise<PutResult> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || item.version !== expectedVersion + 1) {
      throw new Error('Ongeldige recordversie.');
    }
    await this.checkSession();
    const { data, error } = await this.client.schema('pe').rpc('put_item', {
      p_module: item.module, p_item_id: item.itemId, p_version: item.version,
      p_expected_version: expectedVersion, p_iv: item.iv, p_ciphertext: item.ciphertext, p_deleted: item.deleted
    });
    if (error) throw new Error('Schrijven naar lokale P-5-server mislukt.');
    await this.checkSession();
    const result = object(data);
    if (result.ok === true && positive(result.seq)) return { ok: true, seq: result.seq };
    if (result.ok === false) {
      const current = serverItem(result.current, false);
      if (current.module !== item.module || current.itemId !== item.itemId) throw new Error('Ongeldig conflict van lokale P-5-server.');
      return { ok: false, current };
    }
    throw new Error('Ongeldig antwoord van lokale P-5-server.');
  }
}
