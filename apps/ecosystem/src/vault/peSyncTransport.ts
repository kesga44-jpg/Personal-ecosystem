import type { SupabaseClient } from '@supabase/supabase-js';
import type { EncryptedItem } from './crypto';
import { PeAuthorizedRequests } from './peAuth';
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
  private readonly requests: PeAuthorizedRequests;

  constructor(client: SupabaseClient, userId: string) {
    this.requests = new PeAuthorizedRequests(client, userId);
  }

  async pull(since: number): Promise<{ items: ServerItem[]; cursor: number }> {
    if (!Number.isSafeInteger(since) || since < 0) throw new Error('Ongeldig syncvolgnummer.');
    const request = await this.requests.begin();
    const items: ServerItem[] = [];
    let cursor = since;
    for (;;) {
      const { data, error } = await request.client.schema('pe').from('items')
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
    await request.confirm();
    return { items, cursor };
  }

  async put(item: EncryptedItem, expectedVersion: number): Promise<PutResult> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || item.version !== expectedVersion + 1) {
      throw new Error('Ongeldige recordversie.');
    }
    const request = await this.requests.begin();
    const { data, error } = await request.client.schema('pe').rpc('put_item', {
      p_module: item.module, p_item_id: item.itemId, p_version: item.version,
      p_expected_version: expectedVersion, p_iv: item.iv, p_ciphertext: item.ciphertext, p_deleted: item.deleted
    });
    if (error) throw new Error('Schrijven naar PE-syncserver mislukt; de uitkomst is mogelijk onbekend.');
    try {
      await request.confirm();
    } catch (cause) {
      throw new Error('De PE-sessie kon na het schrijven niet worden bevestigd; de schrijfuitkomst is mogelijk onbekend.', { cause });
    }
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
