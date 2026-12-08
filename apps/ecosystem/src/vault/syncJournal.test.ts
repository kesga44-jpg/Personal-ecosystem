// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalDatabaseConfig } from '@ecosystem/storage';
import { createVault } from './crypto';
import { openEncryptedSyncAdapter } from './encryptedSyncAdapter';
import { MemoryServer, type SyncServer } from './sync';
import { openSyncJournal } from './syncJournal';
import { SYNC_JOURNAL_DATABASE_NAME } from './syncJournalConfig';

const userId = '9c38b26f-7c32-4bd0-8d01-6556e61fa001';
const config: LocalDatabaseConfig = {
  appId: 'groei', databaseName: 'synthetic-sync-journal-module', version: 1, stores: ['items'], migrations: {}
};
let dek: CryptoKey;
beforeAll(async () => { dek = (await createVault('synthetisch testwachtwoord')).dek; }, 30_000);

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Testdatabase wordt nog gebruikt.'));
  });
}

beforeEach(() => {
  const queues = new Map<string, Promise<void>>();
  vi.stubGlobal('navigator', {
    locks: {
      request: async (name: string, _options: LockOptions, operation: () => Promise<unknown>) => {
        const previous = queues.get(name) ?? Promise.resolve();
        let release!: () => void;
        const current = new Promise<void>((resolve) => { release = resolve; });
        queues.set(name, previous.then(() => current));
        await previous;
        try { return await operation(); } finally { release(); }
      }
    }
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await deleteDatabase(SYNC_JOURNAL_DATABASE_NAME);
  await deleteDatabase(`${config.databaseName}-encrypted`);
});

describe('versleutelde syncboekhouding', () => {
  it('vereist expliciete initialisatie en bindt de opgeslagen toestand aan het account', async () => {
    const first = await openSyncJournal(userId, { getKey: () => dek });
    const other = await openSyncJournal('9c38b26f-7c32-4bd0-8d01-6556e61fa002', { getKey: () => dek });
    try {
      await expect(first.read()).rejects.toThrow('ontbreekt of is ongeldig');
      await first.initialize();
      await expect(first.initialize()).rejects.toThrow('bestaat al');
      await expect(other.read()).rejects.toThrow('ander account');
      expect(await first.read()).toEqual({ state: { cursor: 0, entries: {}, conflicts: [] }, inProgress: false });
    } finally {
      first.close();
      other.close();
    }
  });

  it('bewaart de toestand versleuteld en weigert automatisch herstel na een verloren bevestiging', async () => {
    let journal = await openSyncJournal(userId, { getKey: () => dek });
    const local = await openEncryptedSyncAdapter([config], { getKey: () => dek });
    const server = new MemoryServer();
    const id = JSON.stringify(['items', 'geheime-id']);
    const first = { module: 'groei', id, value: { id: 'geheime-id', text: 'eerste waarde' } };
    const second = { ...first, value: { id: 'geheime-id', text: 'tweede waarde' } };
    try {
      await journal.initialize();
      await local.apply(first);
      await journal.run({ local, server });
      await local.apply(second);
      const lostAck: SyncServer = {
        pull: (cursor) => server.pull(cursor),
        async put(item, expectedVersion) {
          await server.put(item, expectedVersion);
          await local.apply(first);
          throw new Error('bevestiging verloren');
        }
      };
      await expect(journal.run({ local, server: lostAck })).rejects.toThrow('bevestiging verloren');
      expect((await journal.read()).inProgress).toBe(true);
      await expect(journal.run({ local, server })).rejects.toThrow('herstel is vereist');
      expect(await local.list()).toEqual([first]);
      expect(server.dump()[0]!.version).toBe(2);

      const raw = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(SYNC_JOURNAL_DATABASE_NAME);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const stored = await new Promise<unknown[]>((resolve, reject) => {
        const request = raw.transaction('journal').objectStore('journal').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      raw.close();
      expect(JSON.stringify(stored)).not.toMatch(/geheime-id|eerste waarde|tweede waarde|9c38b26f/);
      journal.close();
      journal = await openSyncJournal(userId, { getKey: () => dek });
      await expect(journal.recover({ local, server: new MemoryServer() })).rejects.toThrow('serverrecord ontbreekt');
      expect((await journal.read()).inProgress).toBe(true);
      const recovered = await journal.recover({ local, server });
      expect(recovered.conflicts).toMatchObject([{ module: 'groei', id, local: first.value, server: second.value, serverVersion: 2 }]);
      expect(await local.list()).toEqual([first]);
      expect((await journal.read()).inProgress).toBe(false);
      await journal.resolve({ local, module: 'groei', id, choice: 'local' });
      expect((await journal.run({ local, server })).pushed).toBe(1);
      expect(server.dump()[0]!.version).toBe(3);
    } finally {
      journal.close();
      local.close();
    }
  });
});
