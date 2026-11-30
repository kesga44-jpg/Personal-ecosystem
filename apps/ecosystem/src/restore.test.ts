import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { databaseConfig as hub } from '@ecosystem/hub/App';
import { databaseConfig as sport } from '@ecosystem/sportapp/App';
import { databaseConfig as sidequest } from '@ecosystem/sidequest/App';
import {
  centralRestoreBarrier,
  clearCentralRestoreBarrier,
  clearCentralRestoreJournal,
  createCentralRestoreJournal,
  installDatabaseOpener,
  markCentralRestoreCommitted,
  markCentralRestoreRecovered,
  openEncryptedLocalDatabase,
  openLocalDatabase,
  readCentralRestoreJournal,
  setCentralRestoreBarrier,
  updateCentralRestoreJournal,
  withCrossTabDatabaseLock,
  type CentralRestoreJournal,
  type LocalDatabase,
  type LocalDatabaseConfig,
  type LocalExport
} from '@ecosystem/storage';
import { databaseConfig as lichaam } from './modules/lichaam/storage';
import { databaseConfig as dagboek } from './modules/dagboek/storage';
import { databaseConfig as voeding } from './modules/voeding/storage';
import { databaseConfig as kracht } from './modules/kracht/storage';
import { databaseConfig as duur } from './modules/duur/storage';
import { databaseConfig as groei } from './modules/groei/storage';
import { databaseConfig as financien } from './modules/financien/storage';
import { restoreCentralData, recoverCentralRestoreAtStartup, type CentralRestoreOptions } from './restore';
import { createVault, decryptRecord, encryptRecord, randomItemId } from './vault/crypto';

const configs = [hub, sport, sidequest, lichaam, dagboek, voeding, kracht, duur, groei, financien] as const;
const journalName = 'personal-ecosystem-central-restore-journal';
let lockTails = new Map<string, Promise<void>>();

function installLocks(): void {
  lockTails = new Map();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: async <T>(
        _name: string,
        optionsOrCallback: LockOptions | LockGrantedCallback<T>,
        maybeCallback?: LockGrantedCallback<T>
      ) => {
        const options = typeof optionsOrCallback === 'function' ? undefined : optionsOrCallback;
        const callback = typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback!;
        const name = _name;
        const previous = lockTails.get(name) ?? Promise.resolve();
        let release!: () => void;
        const current = new Promise<void>((resolve) => { release = resolve; });
        lockTails.set(name, current);
        await previous;
        try {
          return await callback({
            name,
            mode: options?.mode ?? 'exclusive'
          });
        } finally {
          release();
          if (lockTails.get(name) === current) lockTails.delete(name);
        }
      }
    } satisfies Pick<LockManager, 'request'>
  });
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error(`Database ${name} is still open.`));
  });
}

async function resetDatabases(): Promise<void> {
  await deleteDatabase(journalName).catch(() => undefined);
  for (const config of configs) {
    await deleteDatabase(config.databaseName).catch(() => undefined);
    await deleteDatabase(`${config.databaseName}-encrypted`).catch(() => undefined);
  }
}

function storageOptions(overrides: Partial<CentralRestoreOptions> = {}): CentralRestoreOptions {
  return {
    withLock: withCrossTabDatabaseLock,
    readBarrier: centralRestoreBarrier,
    setBarrier: setCentralRestoreBarrier,
    clearBarrier: clearCentralRestoreBarrier,
    readJournal: readCentralRestoreJournal,
    createJournal: createCentralRestoreJournal,
    updateJournal: updateCentralRestoreJournal,
    clearJournal: clearCentralRestoreJournal,
    markCommitted: markCentralRestoreCommitted,
    markRecovered: markCentralRestoreRecovered,
    restoreSnapshot: async (snapshot) => {
      const { restoreDatabaseRecoverySnapshotUnderLock } = await import('@ecosystem/storage');
      await restoreDatabaseRecoverySnapshotUnderLock(snapshot);
    },
    announce: vi.fn(),
    ...overrides
  };
}

async function openAll(): Promise<Record<string, LocalDatabase>> {
  const databases: Record<string, LocalDatabase> = {};
  for (const config of configs) databases[config.appId] = await openLocalDatabase(config);
  return databases;
}

async function seedOriginals(): Promise<void> {
  for (const config of configs) {
    const database = await openLocalDatabase(config);
    await database.put(config.stores[0]!, { id: `original-${config.appId}`, value: 'synthetic original' });
    database.close();
  }
}

function targetExport(config: LocalDatabaseConfig): LocalExport {
  return {
    format: 'personal-ecosystem-local-data',
    appId: config.appId,
    schemaVersion: config.version,
    exportedAt: '2026-11-29T12:00:00.000Z',
    stores: Object.fromEntries(config.stores.map((store, index) => [
      store,
      index === 0 ? [{ id: `restored-${config.appId}`, value: 'synthetic restored' }] : []
    ]))
  };
}

const restoreInputs = () => configs.map((config) => ({ id: config.appId, data: targetExport(config) }));

async function runRestore(
  options = storageOptions(),
  mutate?: (databases: Record<string, LocalDatabase>) => void
): Promise<void> {
  await restoreCentralData(restoreInputs(), async () => {
    const databases = await openAll();
    mutate?.(databases);
    return databases;
  }, undefined, options);
}

async function exportedRecords(id: string): Promise<Record<string, LocalExport['stores'][string]>> {
  const config = configs.find((entry) => entry.appId === id)!;
  const database = await openLocalDatabase(config);
  try {
    return (await database.exportData()).stores;
  } finally {
    database.close();
  }
}

async function rawFirstStoreRecords(config: LocalDatabaseConfig): Promise<unknown[]> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(config.databaseName, config.version);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const transaction = database.transaction(config.stores[0]!, 'readonly');
    const request = transaction.objectStore(config.stores[0]!).getAll();
    return await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function expectOriginalState(): Promise<void> {
  for (const config of configs) {
    await expect(exportedRecords(config.appId)).resolves.toEqual({
      ...Object.fromEntries(config.stores.map((store) => [store, []])),
      [config.stores[0]!]: [{ id: `original-${config.appId}`, value: 'synthetic original' }]
    });
  }
}

async function expectRestoredState(): Promise<void> {
  for (const config of configs) {
    await expect(exportedRecords(config.appId)).resolves.toEqual(targetExport(config).stores);
  }
}

beforeEach(async () => {
  installLocks();
  localStorage.clear();
  await resetDatabases();
  await seedOriginals();
});

describe('centrale back-upherstel met duurzame terugval', () => {
  it('herstelt alle tien geregistreerde databases en verwijdert daarna het journaal', async () => {
    await runRestore();
    await expectRestoredState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('houdt de geverifieerde restore geblokkeerd en hervat afronding als journaalverwijdering faalt', async () => {
    await expect(runRestore(storageOptions({
      clearJournal: async () => { throw new Error('synthetic journal cleanup failure'); }
    }))).rejects.toThrow('De gegevens zijn volledig hersteld');
    expect(centralRestoreBarrier()).toMatch(/^committed:[a-f0-9]{32}$/);
    expect(await readCentralRestoreJournal()).not.toBeNull();
    for (const config of configs) {
      await expect(rawFirstStoreRecords(config)).resolves.toEqual([
        { id: `restored-${config.appId}`, value: 'synthetic restored' }
      ]);
    }

    await recoverCentralRestoreAtStartup(storageOptions());
    await expectRestoredState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('draait terug bij een fout op elke databasegrens, ook nadat die database al is vervangen', async () => {
    for (let failureIndex = 0; failureIndex < configs.length; failureIndex += 1) {
      await resetDatabases();
      await seedOriginals();
      const failureId = configs[failureIndex]!.appId;
      await expect(runRestore(storageOptions(), (databases) => {
        const database = databases[failureId]!;
        const restore = database.restoreUnderLock.bind(database);
        database.restoreUnderLock = async (data) => {
          await restore(data);
          throw new Error(`synthetic failure after ${failureId}`);
        };
      })).rejects.toThrow('De oorspronkelijke gegevens zijn volledig teruggezet');
      await expectOriginalState();
      expect(await readCentralRestoreJournal()).toBeNull();
      expect(centralRestoreBarrier()).toBeNull();
    }
  });

  it('wijzigt geen database als de initiële herstelsnapshot niet kan worden gemaakt', async () => {
    await expect(runRestore(storageOptions(), (databases) => {
      databases[configs[3]!.appId]!.createRecoverySnapshotUnderLock = async () => {
        throw new DOMException('synthetic quota exceeded', 'QuotaExceededError');
      };
    })).rejects.toThrow('synthetic quota exceeded');
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('weigert herstel voordat er wordt gelezen of geschreven als de duurzame blokkade niet kan worden gezet', async () => {
    await expect(runRestore(storageOptions({
      setBarrier: () => { throw new Error('synthetic barrier storage failure'); }
    }))).rejects.toThrow('synthetic barrier storage failure');
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('herstelt wanneer het journaal niet kan worden aangemaakt vóór de eerste wijziging', async () => {
    await expect(runRestore(storageOptions({
      createJournal: async () => { throw new DOMException('synthetic journal quota', 'QuotaExceededError'); }
    }))).rejects.toThrow('synthetic journal quota');
    await expectOriginalState();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('blijft geblokkeerd wanneer een update van het terugzetjournaal mislukt', async () => {
    const operationId = 'synthetic-recovery-journal-failure';
    const databases = await openAll();
    const snapshots = [];
    for (const config of configs) snapshots.push(await databases[config.appId]!.createRecoverySnapshotUnderLock());
    Object.values(databases).forEach((database) => database.close());
    setCentralRestoreBarrier(operationId);
    await createCentralRestoreJournal({
      operationId,
      createdAt: new Date().toISOString(),
      phase: 'applying',
      modules: configs.map(({ appId }) => appId)
    }, snapshots);

    await expect(recoverCentralRestoreAtStartup(storageOptions({
      updateJournal: async () => { throw new Error('synthetic recovery journal write failure'); }
    }))).rejects.toThrow('De app blijft geblokkeerd');
    expect(centralRestoreBarrier()).toBe(operationId);
    expect(await readCentralRestoreJournal()).not.toBeNull();
    await expect(rawFirstStoreRecords(configs[0]!)).resolves.toEqual([
      { id: `original-${configs[0]!.appId}`, value: 'synthetic original' }
    ]);
  });

  it('hervat afronding veilig als oorspronkelijke data zijn teruggezet maar journaalverwijdering faalt', async () => {
    const first = configs[0]!;
    await expect(runRestore(storageOptions({
      clearJournal: async () => { throw new Error('synthetic rollback journal cleanup failure'); }
    }), (databases) => {
      const database = databases[first.appId]!;
      const restore = database.restoreUnderLock.bind(database);
      database.restoreUnderLock = async (data) => {
        await restore(data);
        throw new Error('synthetic failure after replacement');
      };
    })).rejects.toThrow('automatisch terugzetten is nog niet bevestigd');
    expect(centralRestoreBarrier()).toMatch(/^recovered:[a-f0-9]{32}$/);
    expect(await readCentralRestoreJournal()).not.toBeNull();
    for (const config of configs) {
      await expect(rawFirstStoreRecords(config)).resolves.toEqual([
        { id: `original-${config.appId}`, value: 'synthetic original' }
      ]);
    }

    await recoverCentralRestoreAtStartup(storageOptions());
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('draait terug als een per-database voortgangsupdate van het journaal faalt', async () => {
    let failed = false;
    await expect(runRestore(storageOptions({
      updateJournal: async (operation) => {
        if (!failed && operation.phase === 'applying' && operation.completedModules.length === 1) {
          failed = true;
          throw new Error('synthetic progress journal failure');
        }
        await updateCentralRestoreJournal(operation);
      }
    }))).rejects.toThrow('De oorspronkelijke gegevens zijn volledig teruggezet');
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('herstelt na een gesimuleerde onderbreking en herhaalde startup-recovery is idempotent', async () => {
    const operationId = 'synthetic-interrupted-restore';
    const databases = await openAll();
    const snapshots = [];
    for (const config of configs) snapshots.push(await databases[config.appId]!.createRecoverySnapshotUnderLock());
    setCentralRestoreBarrier(operationId);
    const operation: Omit<CentralRestoreJournal, 'id' | 'completedModules'> = {
      operationId,
      createdAt: new Date().toISOString(),
      phase: 'applying',
      modules: configs.map(({ appId }) => appId)
    };
    await createCentralRestoreJournal(operation, snapshots);
    const first = configs[0]!;
    await databases[first.appId]!.restoreUnderLock(targetExport(first));
    await updateCentralRestoreJournal({
      ...operation,
      id: 'active',
      completedModules: [first.appId]
    });
    Object.values(databases).forEach((database) => database.close());

    await recoverCentralRestoreAtStartup(storageOptions());
    await recoverCentralRestoreAtStartup(storageOptions());
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('faalt gesloten als de actieve herstelblokkade geen hersteljournaal meer heeft', async () => {
    const operationId = 'synthetic-missing-journal';
    setCentralRestoreBarrier(operationId);
    await expect(recoverCentralRestoreAtStartup(storageOptions())).rejects.toThrow('De app blijft geblokkeerd');
    expect(centralRestoreBarrier()).toBe(operationId);
    await expect(rawFirstStoreRecords(configs[0]!)).resolves.toEqual([
      { id: `original-${configs[0]!.appId}`, value: 'synthetic original' }
    ]);
  });

  it('behoudt een volledig toegepaste restore als de app wordt onderbroken tijdens afronden', async () => {
    const operationId = '0123456789abcdef0123456789abcdef';
    const databases = await openAll();
    const snapshots = [];
    for (const config of configs) snapshots.push(await databases[config.appId]!.createRecoverySnapshotUnderLock());
    await createCentralRestoreJournal({
      operationId,
      createdAt: new Date().toISOString(),
      phase: 'applying',
      modules: configs.map(({ appId }) => appId)
    }, snapshots);
    for (const config of configs) await databases[config.appId]!.restoreUnderLock(targetExport(config));
    Object.values(databases).forEach((database) => database.close());
    setCentralRestoreBarrier(operationId);
    markCentralRestoreCommitted(operationId);

    await recoverCentralRestoreAtStartup(storageOptions());
    await expectRestoredState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('faalt gesloten als een database niet kan worden heropend en herstelt na een veilige retry', async () => {
    const operationId = 'synthetic-reopen-failure';
    const databases = await openAll();
    const snapshots = [];
    for (const config of configs) snapshots.push(await databases[config.appId]!.createRecoverySnapshotUnderLock());
    Object.values(databases).forEach((database) => database.close());
    setCentralRestoreBarrier(operationId);
    await createCentralRestoreJournal({
      operationId,
      createdAt: new Date().toISOString(),
      phase: 'applying',
      modules: configs.map(({ appId }) => appId)
    }, snapshots);

    let fail = true;
    const failing = storageOptions({
      restoreSnapshot: async (snapshot) => {
        if (fail && snapshot.appId === configs[2]!.appId) throw new Error('synthetic database cannot be reopened');
        const { restoreDatabaseRecoverySnapshotUnderLock } = await import('@ecosystem/storage');
        await restoreDatabaseRecoverySnapshotUnderLock(snapshot);
      }
    });
    await expect(recoverCentralRestoreAtStartup(failing)).rejects.toThrow('De app blijft geblokkeerd');
    expect(centralRestoreBarrier()).toBe(operationId);
    expect(await readCentralRestoreJournal()).not.toBeNull();
    fail = false;
    await recoverCentralRestoreAtStartup(failing);
    await expectOriginalState();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('weigert herstel in een browser zonder Web Locks', async () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    await expect(runRestore()).rejects.toThrow('browservergrendeling tussen tabbladen');
    await expectOriginalState();
    expect(await readCentralRestoreJournal()).toBeNull();
    expect(centralRestoreBarrier()).toBeNull();
  });

  it('herstelt versleutelde databases vanuit ruwe snapshots zonder een ontgrendelde kluis', async () => {
    const { dek } = await createVault('synthetic restore test passphrase');
    const codec = { encryptRecord, decryptRecord, randomItemId };
    const keyProvider = { getKey: () => dek };
    installDatabaseOpener((config) => openEncryptedLocalDatabase(config, { codec, keyProvider }));
    try {
      for (const config of configs) {
        const database = await openLocalDatabase(config);
        await database.put(config.stores[0]!, { id: `encrypted-original-${config.appId}`, value: 'synthetic encrypted original' });
        database.close();
      }

      const databases = await openAll();
      const snapshots = [];
      for (const config of configs) snapshots.push(await databases[config.appId]!.createRecoverySnapshotUnderLock());
      const operationId = 'synthetic-encrypted-interruption';
      setCentralRestoreBarrier(operationId);
      await createCentralRestoreJournal({
        operationId,
        createdAt: new Date().toISOString(),
        phase: 'applying',
        modules: configs.map(({ appId }) => appId)
      }, snapshots);
      const changed = configs[0]!;
      await databases[changed.appId]!.restoreUnderLock(targetExport(changed));
      Object.values(databases).forEach((database) => database.close());

      installDatabaseOpener(null);
      await recoverCentralRestoreAtStartup(storageOptions());
      installDatabaseOpener((config) => openEncryptedLocalDatabase(config, { codec, keyProvider }));
      for (const config of configs) {
        const database = await openLocalDatabase(config);
        try {
          await expect(database.list(config.stores[0]!)).resolves.toEqual([
            { id: `encrypted-original-${config.appId}`, value: 'synthetic encrypted original' }
          ]);
        } finally {
          database.close();
        }
      }
      expect(await readCentralRestoreJournal()).toBeNull();
      expect(centralRestoreBarrier()).toBeNull();
    } finally {
      installDatabaseOpener(null);
    }
  }, 30_000);

  it('serialiseert twee gelijktijdige herstelacties', async () => {
    let releaseFirst!: () => void;
    let markFirstPaused!: () => void;
    const firstPaused = new Promise<void>((resolve) => { markFirstPaused = resolve; });
    const holdFirst = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let paused = false;
    const firstOptions = storageOptions({
      updateJournal: async (operation) => {
        await updateCentralRestoreJournal(operation);
        if (!paused && operation.phase === 'applying' && operation.completedModules.length === 1) {
          paused = true;
          markFirstPaused();
          await holdFirst;
        }
      }
    });
    const firstRestore = runRestore(firstOptions);
    await firstPaused;

    const secondInputs = restoreInputs().map(({ id, data }) => ({
      id,
      data: { ...data, stores: Object.fromEntries(data.stores && Object.entries(data.stores).map(([store, records]) => [
        store,
        store === configs.find((config) => config.appId === id)!.stores[0]
          ? [{ id: `second-${id}`, value: 'synthetic second restore' }]
          : records
      ])) }
    }));
    const secondRestore = restoreCentralData(secondInputs, openAll, undefined, storageOptions());
    releaseFirst();
    await Promise.all([firstRestore, secondRestore]);
    for (const config of configs) {
      const stores = await exportedRecords(config.appId);
      expect(stores[config.stores[0]!]![0]).toEqual({ id: `second-${config.appId}`, value: 'synthetic second restore' });
    }
    expect(await readCentralRestoreJournal()).toBeNull();
  });

  it('houdt een write uit een tweede tab buiten het herstel en laat hem pas na afronding doorgaan', async () => {
    let releaseRestore!: () => void;
    let markRestorePaused!: () => void;
    const restorePaused = new Promise<void>((resolve) => { markRestorePaused = resolve; });
    const holdRestore = new Promise<void>((resolve) => { releaseRestore = resolve; });
    let paused = false;
    const restoreOptions = storageOptions({
      updateJournal: async (operation) => {
        await updateCentralRestoreJournal(operation);
        if (!paused && operation.phase === 'applying' && operation.completedModules.length === 1) {
          paused = true;
          markRestorePaused();
          await holdRestore;
        }
      }
    });
    const restore = runRestore(restoreOptions);
    await restorePaused;
    const concurrent = await openLocalDatabase(configs[0]);
    let writeFinished = false;
    const write = concurrent.put(configs[0].stores[0]!, { id: 'concurrent-write', value: 'synthetic second tab' })
      .then(() => { writeFinished = true; });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(writeFinished).toBe(false);
    releaseRestore();
    await Promise.all([restore, write]);
    concurrent.close();
    expect(writeFinished).toBe(true);
    await expect(exportedRecords(configs[0].appId)).resolves.toMatchObject({
      [configs[0].stores[0]!]: expect.arrayContaining([
        { id: `restored-${configs[0].appId}`, value: 'synthetic restored' },
        { id: 'concurrent-write', value: 'synthetic second tab' }
      ])
    });
  });
});
