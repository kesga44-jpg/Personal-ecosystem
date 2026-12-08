// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { LocalDatabaseConfig } from '@ecosystem/storage';
import { createVault } from './crypto';
import { openEncryptedSyncAdapter } from './encryptedSyncAdapter';
import { emptySyncState, MemoryServer, syncOnce } from './sync';

let dek: CryptoKey;
beforeAll(async () => { dek = (await createVault('synthetisch testwachtwoord')).dek; }, 30_000);

function config(name: string): LocalDatabaseConfig {
  return { appId: 'groei', databaseName: name, version: 1, stores: ['items', 'notes'], migrations: {} };
}

describe('versleutelde syncadapter voor module-records', () => {
  it('synchroniseert identieke record-ID’s in verschillende stores zonder botsing', async () => {
    const first = await openEncryptedSyncAdapter([config('sync-adapter-one')], { getKey: () => dek });
    const second = await openEncryptedSyncAdapter([config('sync-adapter-two')], { getKey: () => dek });
    const server = new MemoryServer();
    const item = { module: 'groei', id: JSON.stringify(['items', 'dezelfde-id']), value: { id: 'dezelfde-id', text: 'doel' } };
    const note = { module: 'groei', id: JSON.stringify(['notes', 'dezelfde-id']), value: { id: 'dezelfde-id', text: 'notitie' } };
    try {
      await first.apply(item);
      await first.apply(note);
      const pushed = await syncOnce({ dek, local: first, server, state: emptySyncState() });
      expect(pushed.pushed).toBe(2);
      expect(JSON.stringify(server.dump())).not.toMatch(/dezelfde-id|notitie|doel/);
      const pulled = await syncOnce({ dek, local: second, server, state: emptySyncState() });
      expect(pulled.pulled).toBe(2);
      expect(await second.list()).toEqual([item, note]);

      expect(await second.applyIfUnchanged({ ...item, value: null }, note.value)).toBe(false);
      expect(await second.applyIfUnchanged({ ...item, value: null }, item.value)).toBe(true);
      expect(await second.list()).toEqual([note]);
      await expect(second.applyIfUnchanged({ ...note, value: { id: 'anders' } }, note.value))
        .rejects.toThrow('hoort niet bij');
    } finally {
      first.close();
      second.close();
    }
  });

  it('weigert ongeldige of dubbelzinnige module- en recordidentiteiten', async () => {
    const cfg = config('sync-adapter-validation');
    await expect(openEncryptedSyncAdapter([cfg, cfg], { getKey: () => dek })).rejects.toThrow('unieke');
    const adapter = await openEncryptedSyncAdapter([cfg], { getKey: () => dek });
    try {
      await expect(adapter.apply({ module: 'andere', id: '[]', value: null })).rejects.toThrow('Onbekende syncmodule');
      await expect(adapter.apply({ module: 'groei', id: '["items", "x"]', value: null })).rejects.toThrow('syncidentiteit');
      await expect(adapter.apply({ module: 'groei', id: '["anders","x"]', value: null })).rejects.toThrow('Onbekende store');
    } finally {
      adapter.close();
    }
  });
});
