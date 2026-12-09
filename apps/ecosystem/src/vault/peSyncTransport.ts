import type { SupabaseClient } from '@supabase/supabase-js';
import type { EncryptedItem } from './crypto';
import { createPeTokenClient, peOnlineSessionVerifier } from './peAuth';
import type { PutResult, ServerItem, SyncServer } from './sync';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ongeldig antwoord van PE-syncserver.');
  return value as Record<string, unknown>;
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function parsePeServerItem(value: unknown, snakeCase: boolean): ServerItem {
  const row = object(value);
  const itemId = snakeCase ? row.item_id : row.itemId;
  if (typeof row.module !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(row.module) ||
      typeof itemId !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(itemId) ||
      !positive(row.version) || !positive(row.seq) ||
      typeof row.iv !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(row.iv) ||
      typeof row.ciphertext !== 'string' || row.ciphertext.length < 1 || row.ciphertext.length > 2000000 ||
      typeof row.deleted !== 'boolean') {
    throw new Error('Ongeldig record van PE-syncserver.');
  }
  return { module: row.module, itemId, version: row.version, seq: row.seq, iv: row.iv, ciphertext: row.ciphertext, deleted: row.deleted };
}

/** Niet aangesloten: pas gebruiken na afzonderlijke vrijgave van projectconfiguratie en P-5. */
export class PeSyncTransport implements SyncServer {
  private readonly verify;

  constructor(private readonly client: SupabaseClient, private readonly userId: string) {
    if (!userId) throw new Error('Een PE-account is vereist voor synchronisatie.');
    this.verify = peOnlineSessionVerifier(client);
  }

  private async checkedToken(): Promise<string> {
    const current = await this.client.auth.getSession();
    const token = current.data.session?.access_token;
    if (current.error || !token) throw new Error('De PE-sessie ontbreekt.');
    const verified = await this.verify(token);
    if (verified.userId !== this.userId || verified.assurance !== 'aal2') {
      throw new Error('Synchronisatie vereist de juiste PE-sessie met TOTP.');
    }
    return token;
  }

  async pull(since: number): Promise<{ items: ServerItem[]; cursor: number }> {
    if (!Number.isSafeInteger(since) || since < 0) throw new Error('Ongeldig syncvolgnummer.');
    const token = await this.checkedToken();
    const scoped = createPeTokenClient(this.client, token);
    const items: ServerItem[] = [];
    let cursor = since;
    for (;;) {
      const { data, error } = await scoped.schema('pe').from('items')
        .select('module,item_id,version,iv,ciphertext,deleted,seq')
        .gt('seq', cursor).order('seq', { ascending: true }).limit(1000);
      if (error || !Array.isArray(data)) throw new Error('Ophalen bij PE-syncserver mislukt.');
      if (data.length === 0) break;
      for (const raw of data) {
        const item = parsePeServerItem(raw, true);
        if (item.seq <= cursor) throw new Error('Ongeldige volgorde van PE-syncserver.');
        cursor = item.seq;
        items.push(item);
      }
    }
    if (await this.checkedToken() !== token) throw new Error('De PE-sessie is tijdens synchronisatie gewijzigd.');
    return { items, cursor };
  }

  async put(item: EncryptedItem, expectedVersion: number): Promise<PutResult> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || item.version !== expectedVersion + 1) {
      throw new Error('Ongeldige recordversie.');
    }
    const token = await this.checkedToken();
    const scoped = createPeTokenClient(this.client, token);
    const { data, error } = await scoped.schema('pe').rpc('put_item', {
      p_module: item.module, p_item_id: item.itemId, p_version: item.version,
      p_expected_version: expectedVersion, p_iv: item.iv, p_ciphertext: item.ciphertext, p_deleted: item.deleted
    });
    if (error) throw new Error('Schrijven naar PE-syncserver mislukt; de uitkomst is mogelijk onbekend.');
    if (await this.checkedToken() !== token) throw new Error('De PE-sessie is tijdens synchronisatie gewijzigd; de schrijfuitkomst is mogelijk onbekend.');
    const result = object(data);
    if (result.ok === true && positive(result.seq)) return { ok: true, seq: result.seq };
    if (result.ok === false) {
      const current = parsePeServerItem(result.current, false);
      if (current.module !== item.module || current.itemId !== item.itemId) throw new Error('Ongeldig conflict van PE-syncserver.');
      return { ok: false, current };
    }
    throw new Error('Ongeldig antwoord van PE-syncserver; de schrijfuitkomst is mogelijk onbekend.');
  }
}
