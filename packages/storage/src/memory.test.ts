import { describe, expect, it } from 'vitest';
import { openPlainLocalDatabase, type LocalDatabase, type LocalDatabaseConfig } from './index';
import { createMemoryDatabase } from './memory';

const config: LocalDatabaseConfig = {
  appId: 'memory-contract',
  databaseName: 'memory-contract-db',
  version: 1,
  stores: ['items', 'notes'],
  migrations: { 1: (database) => { database.createObjectStore('items', { keyPath: 'id' }); database.createObjectStore('notes', { keyPath: 'id' }); } }
};

// Dezelfde contracttest draait tegen IndexedDB en de testadapter, zodat ze niet uit elkaar lopen.
const adapters: [string, () => Promise<LocalDatabase>][] = [
  ['IndexedDB', () => openPlainLocalDatabase(config)],
  ['geheugen-testadapter', async () => createMemoryDatabase(config)]
];

describe.each(adapters)('LocalDatabase-contract: %s', (_name, open) => {
  it('bewaart, leest, overschrijft en verwijdert records', async () => {
    indexedDB.deleteDatabase(config.databaseName);
    const database = await open();
    await database.put('items', { id: 'a', naam: 'één' });
    await database.put('items', { id: 'a', naam: 'twee' });
    await expect(database.get('items', 'a')).resolves.toEqual({ id: 'a', naam: 'twee' });
    await expect(database.list('items')).resolves.toHaveLength(1);
    await database.remove('items', 'a');
    await expect(database.get('items', 'a')).resolves.toBeUndefined();
    database.close();
  });

  it('putIfAbsent voegt alleen een nieuwe ID toe', async () => {
    indexedDB.deleteDatabase(config.databaseName);
    const database = await open();
    await expect(database.putIfAbsent('notes', { id: 'n' })).resolves.toBe(true);
    await expect(database.putIfAbsent('notes', { id: 'n', nieuw: true })).resolves.toBe(false);
    await expect(database.get('notes', 'n')).resolves.toEqual({ id: 'n' });
    database.close();
  });

  it('weigert een onbekende store en gebruik na sluiten', async () => {
    indexedDB.deleteDatabase(config.databaseName);
    const database = await open();
    await expect(database.list('vreemd')).rejects.toThrow('does not belong');
    database.close();
    await expect(database.list('items')).rejects.toThrow('closed');
  });

  it('exporteert en herstelt volledig, en weigert een back-up van een andere app', async () => {
    indexedDB.deleteDatabase(config.databaseName);
    const database = await open();
    await database.put('items', { id: 'a' });
    const backup = await database.exportData();
    expect(backup).toMatchObject({ format: 'personal-ecosystem-local-data', appId: 'memory-contract', schemaVersion: 1 });
    await database.put('items', { id: 'b' });
    await database.restore(backup);
    expect((await database.list<{ id: string }>('items')).map((record) => record.id)).toEqual(['a']);
    expect(() => database.validateRestore({ ...backup, appId: 'andere-app' })).toThrow();
    database.close();
  });

  it('maakt een herstelsnapshot die de toestand terugzet', async () => {
    indexedDB.deleteDatabase(config.databaseName);
    const database = await open();
    await database.put('notes', { id: 'x' });
    const snapshot = await database.createRecoverySnapshotUnderLock();
    await database.remove('notes', 'x');
    await database.restoreRecoverySnapshotUnderLock(snapshot);
    await expect(database.get('notes', 'x')).resolves.toEqual({ id: 'x' });
    database.close();
  });
});

describe('geheugen-testadapter', () => {
  it('geeft kopieën terug, zodat wijzigingen buiten de opslag die niet aantasten', async () => {
    const database = createMemoryDatabase(config);
    const record = { id: 'k', waarde: 1 };
    await database.put('items', record);
    record.waarde = 2;
    expect(await database.get('items', 'k')).toEqual({ id: 'k', waarde: 1 });
  });
});
