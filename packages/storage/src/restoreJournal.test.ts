import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearCentralRestoreJournal,
  createCentralRestoreJournal,
  readCentralRestoreJournal,
  updateCentralRestoreJournal,
  type CentralRestoreJournal,
  type DatabaseRecoverySnapshot
} from './index';

const operation: Omit<CentralRestoreJournal, 'id' | 'completedModules'> = {
  operationId: 'synthetic-operation',
  createdAt: '2026-11-29T12:00:00.000Z',
  phase: 'applying',
  modules: ['synthetic-module']
};

const snapshot: DatabaseRecoverySnapshot = {
  format: 'personal-ecosystem-recovery-snapshot',
  appId: 'synthetic-module',
  databaseName: 'synthetic-recovery-db',
  physicalName: 'synthetic-recovery-db',
  schemaVersion: 1,
  encrypted: false,
  stores: { records: [{ id: 'original', value: 'synthetic' }] }
};

afterEach(async () => {
  await clearCentralRestoreJournal('synthetic-operation').catch(() => undefined);
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase('personal-ecosystem-central-restore-journal');
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Restore journal database deletion was blocked.'));
  });
});

describe('duurzaam centraal hersteljournaal', () => {
  it('bewaart de momentopnamen en voortgang over nieuwe journalverbindingen heen', async () => {
    await createCentralRestoreJournal(operation, [snapshot]);
    const stored = await readCentralRestoreJournal();
    expect(stored).toEqual({
      operation: { ...operation, id: 'active', completedModules: [] },
      snapshots: [snapshot]
    });

    await updateCentralRestoreJournal({
      ...operation,
      id: 'active',
      phase: 'recovering',
      completedModules: ['synthetic-module']
    });
    await expect(readCentralRestoreJournal()).resolves.toMatchObject({
      operation: { phase: 'recovering', completedModules: ['synthetic-module'] },
      snapshots: [snapshot]
    });
  });

  it('schrijft operatie en snapshots atomair en weigert een ongeldige snapshot', async () => {
    await expect(createCentralRestoreJournal(operation, [{
      ...snapshot,
      appId: 'different-module'
    }])).rejects.toThrow();
    await expect(readCentralRestoreJournal()).resolves.toBeNull();
  });

  it('cleart operatie en momentopnamen idempotent', async () => {
    await createCentralRestoreJournal(operation, [snapshot]);
    await clearCentralRestoreJournal('synthetic-operation');
    await clearCentralRestoreJournal('synthetic-operation');
    await expect(readCentralRestoreJournal()).resolves.toBeNull();
  });
});
