import { withDatabaseMutationLock, withDatabaseReadLock } from './coordination';
import { createDurableReadwriteTransaction } from './durableTransaction';

export type RecordValue = { id: string };

export type DatabaseMigration = (database: IDBDatabase, transaction: IDBTransaction) => void;

export interface LocalDatabaseConfig {
  appId: string;
  databaseName: string;
  version: number;
  stores: readonly string[];
  migrations: Readonly<Record<number, DatabaseMigration>>;
  /**
   * Omzetting van een back-up van versie n naar n + 1, per doelversie (bijv. `2` zet versie 1 om naar 2).
   * Zo blijven back-ups van een oudere schemaversie herstelbaar. Zonder omzetting wordt een oudere back-up geweigerd.
   */
  validateIncomingRecord?: (store: string, record: RecordValue) => void;
  exportUpgrades?: Readonly<Record<number, (stores: Record<string, RecordValue[]>) => Record<string, RecordValue[]>>>;
}

export interface LocalExport {
  format: 'personal-ecosystem-local-data';
  appId: string;
  schemaVersion: number;
  exportedAt: string;
  stores: Record<string, RecordValue[]>;
}

export interface DatabaseRecoverySnapshot {
  format: 'personal-ecosystem-recovery-snapshot';
  appId: string;
  databaseName: string;
  physicalName: string;
  schemaVersion: number;
  encrypted: boolean;
  stores: Record<string, unknown[]>;
}

export interface LocalDatabase {
  readonly appId: string;
  readonly schemaVersion: number;
  list<T extends RecordValue>(store: string): Promise<T[]>;
  /** Eén record op ID, of undefined. */
  get<T extends RecordValue>(store: string, id: string): Promise<T | undefined>;
  put<T extends RecordValue>(store: string, value: T): Promise<void>;
  /** Atomisch invoegen als de ID nog niet bestaat; false als een andere transactie de ID al heeft. */
  putIfAbsent<T extends RecordValue>(store: string, value: T): Promise<boolean>;
  remove(store: string, id: string): Promise<void>;
  exportData(): Promise<LocalExport>;
  /** Caller already holds the exclusive cross-tab mutation lock. */
  exportDataUnderLock(): Promise<LocalExport>;
  /** Raw pre-restore representation; encrypted databases return ciphertext envelopes, not plaintext. */
  createRecoverySnapshotUnderLock(): Promise<DatabaseRecoverySnapshot>;
  normalizeRestore(data: unknown): LocalExport;
  validateRestore(data: unknown): void;
  restore(data: unknown): Promise<void>;
  /** Caller already holds the exclusive cross-tab mutation lock. */
  restoreUnderLock(data: unknown): Promise<void>;
  /** Restore a raw snapshot while holding the exclusive cross-tab mutation lock. */
  restoreRecoverySnapshotUnderLock(snapshot: DatabaseRecoverySnapshot): Promise<void>;
  close(): void;
}

export function parseLocalBackup(content: string): unknown {
  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new Error('Back-upbestand bevat geen geldige JSON.');
  }
}

export async function runStorageAction(
  action: () => Promise<void>,
  refresh: () => Promise<void>,
  setError: (message: string) => void,
  failureMessage: string
): Promise<boolean> {
  setError('');
  try {
    await action();
  } catch (cause) {
    const details = cause instanceof Error && cause.message.trim() ? cause.message : failureMessage;
    setError(`Opslaan mislukt: ${details}`);
    return false;
  }

  try {
    await refresh();
  } catch {
    setError('De gegevens zijn opgeslagen, maar het overzicht kon niet worden bijgewerkt. Vernieuw de pagina om de gegevens opnieuw te laden.');
  }
  return true;
}

export function assertRecoverySnapshot(config: LocalDatabaseConfig, snapshot: DatabaseRecoverySnapshot, encrypted: boolean): void {
  const expectedStores = [...config.stores].sort();
  const actualStores = Object.keys(snapshot.stores ?? {}).sort();
  if (
    snapshot.format !== 'personal-ecosystem-recovery-snapshot' ||
    snapshot.appId !== config.appId ||
    snapshot.databaseName !== config.databaseName ||
    snapshot.physicalName !== (encrypted ? `${config.databaseName}-encrypted` : config.databaseName) ||
    snapshot.schemaVersion !== config.version ||
    snapshot.encrypted !== encrypted ||
    expectedStores.length !== actualStores.length ||
    expectedStores.some((store, index) => store !== actualStores[index])
  ) {
    throw new Error(`Herstelsnapshot voor ${config.appId} hoort niet bij deze database of dit schema.`);
  }
  for (const [store, records] of Object.entries(snapshot.stores)) {
    if (!Array.isArray(records)) throw new Error(`Herstelsnapshot voor ${config.appId} bevat een ongeldige store.`);
    const keyField = encrypted ? 'itemId' : 'id';
    const ids = records.map((record) =>
      record && typeof record === 'object' ? (record as Record<string, unknown>)[keyField] : undefined
    );
    if (ids.some((id) => typeof id !== 'string' || id.length === 0) || new Set(ids).size !== ids.length) {
      throw new Error(`Herstelsnapshot voor ${config.appId}, store "${store}", bevat ongeldige of dubbele sleutels.`);
    }
    if (encrypted && records.some((record) => (record as Record<string, unknown>).module !== config.appId)) {
      throw new Error(`Herstelsnapshot voor ${config.appId}, store "${store}", bevat een ander module-ID.`);
    }
  }
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Storage transaction failed.'));
  });
}

async function runTransaction<T>(transaction: IDBTransaction, action: () => Promise<T>): Promise<T> {
  const done = transactionDone(transaction);
  try {
    const result = await action();
    await done;
    return result;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already have aborted after a failed request.
    }
    await done.catch(() => undefined);
    throw error;
  }
}

function parseExport(config: LocalDatabaseConfig, input: unknown): LocalExport {
  if (!input || typeof input !== 'object') {
    throw new Error('The selected backup is not a valid data file.');
  }

  const backup = input as Partial<LocalExport>;
  if (
    backup.format !== 'personal-ecosystem-local-data' ||
    backup.appId !== config.appId ||
    typeof backup.schemaVersion !== 'number' ||
    !Number.isInteger(backup.schemaVersion) ||
    backup.schemaVersion < 1 ||
    backup.schemaVersion > config.version ||
    !backup.stores ||
    typeof backup.stores !== 'object' ||
    Array.isArray(backup.stores)
  ) {
    throw new Error('This backup belongs to a different app or an unsupported data version.');
  }

  // Oudere back-up: stap voor stap omzetten naar de huidige versie, op een kopie.
  let stores = backup.stores as Record<string, RecordValue[]>;
  for (let version = backup.schemaVersion + 1; version <= config.version; version += 1) {
    const upgrade = config.exportUpgrades?.[version];
    if (!upgrade) throw new Error('This backup belongs to a different app or an unsupported data version.');
    stores = upgrade({ ...stores });
  }

  const expectedStores = new Set(config.stores);
  const providedStores = Object.keys(stores);
  if (providedStores.length !== expectedStores.size || providedStores.some((store) => !expectedStores.has(store))) {
    throw new Error('The backup contains unexpected data stores.');
  }

  for (const store of config.stores) {
    const records = stores[store];
    if (
      !Array.isArray(records) ||
      records.length > 50_000 ||
      !records.every(
        (record) =>
          record !== null &&
          typeof record === 'object' &&
          typeof (record as RecordValue).id === 'string' &&
          (record as RecordValue).id.trim().length > 0 &&
          (record as RecordValue).id.length <= 200
      )
    ) {
      throw new Error(`The backup contains invalid records for "${store}".`);
    }
    if (new Set(records.map((record) => (record as RecordValue).id)).size !== records.length) {
      throw new Error(`The backup contains duplicate record IDs for "${store}".`);
    }
    if (config.validateIncomingRecord) {
      for (const record of records) config.validateIncomingRecord(store, record);
    }
  }

  return { ...(backup as LocalExport), schemaVersion: config.version, stores };
}

export function validateLocalExport(config: LocalDatabaseConfig, input: unknown): LocalExport {
  return parseExport(config, input);
}

export type DatabaseOpener = (config: LocalDatabaseConfig) => Promise<LocalDatabase>;

let installedOpener: DatabaseOpener | null = null;

/**
 * P-6 (ADR 0031): een geopende kluis installeert hier de versleutelde opener; vergrendelen haalt hem weg.
 * Zo openen alle modules, ook de ingebedde Sport-, Hub- en SIDEQUEST-code, dezelfde versleutelde opslag
 * zonder dat elke aanroep verandert. Zonder geïnstalleerde opener blijft alles zoals het was.
 */
export function installDatabaseOpener(opener: DatabaseOpener | null): void {
  installedOpener = opener;
}

export function hasInstalledDatabaseOpener(): boolean {
  return installedOpener !== null;
}

export function openLocalDatabase(config: LocalDatabaseConfig): Promise<LocalDatabase> {
  return installedOpener ? installedOpener(config) : openPlainLocalDatabase(config);
}

/** De onversleutelde opslag van vóór P-6; alleen voor gewone builds en de overzetting (ADR 0031 § 5). */
export async function openPlainLocalDatabase(config: LocalDatabaseConfig): Promise<LocalDatabase> {
  if (typeof indexedDB === 'undefined') {
    throw new Error('Local database storage is not available in this browser.');
  }

  const openRequest = indexedDB.open(config.databaseName, config.version);
  openRequest.onupgradeneeded = (event) => {
    const database = openRequest.result;
    const transaction = openRequest.transaction;
    if (!transaction) {
      throw new Error('Could not start the local storage migration.');
    }

    const oldVersion = (event as IDBVersionChangeEvent).oldVersion;
    for (let version = oldVersion + 1; version <= config.version; version += 1) {
      const migration = config.migrations[version];
      if (!migration) {
        transaction.abort();
        throw new Error(`Missing local storage migration ${version} for ${config.appId}.`);
      }
      migration(database, transaction);
    }
  };

  const database = await requestResult(openRequest);
  let closed = false;
  database.onversionchange = () => {
    closed = true;
    database.close();
  };
  const assertOpen = () => {
    if (closed) throw new Error('Local database is closed.');
  };
  const assertStore = (store: string) => {
    assertOpen();
    if (!config.stores.includes(store)) {
      throw new Error(`Storage "${store}" does not belong to ${config.appId}.`);
    }
  };
  const exportDataUnderLock = async (): Promise<LocalExport> => {
    assertOpen();
    const transaction = database.transaction([...config.stores], 'readonly');
    return runTransaction(transaction, async () => {
      const stores: Record<string, RecordValue[]> = {};
      await Promise.all(config.stores.map(async (store) => {
        stores[store] = await requestResult(transaction.objectStore(store).getAll()) as RecordValue[];
      }));
      return {
        format: 'personal-ecosystem-local-data',
        appId: config.appId,
        schemaVersion: config.version,
        exportedAt: new Date().toISOString(),
        stores
      };
    });
  };
  const normalizeRestore = (input: unknown): LocalExport => parseExport(config, input);
  const restoreUnderLock = async (input: unknown): Promise<void> => {
    assertOpen();
    const backup = normalizeRestore(input);
    const transaction = createDurableReadwriteTransaction(database, [...config.stores]);
    await runTransaction(transaction, async () => {
      for (const store of config.stores) {
        const objectStore = transaction.objectStore(store);
        await requestResult(objectStore.clear());
        await Promise.all(backup.stores[store]!.map((record) => requestResult(objectStore.put(record))));
      }
    });
  };

  return {
    appId: config.appId,
    schemaVersion: config.version,
    async list<T extends RecordValue>(store: string): Promise<T[]> {
      assertStore(store);
      return withDatabaseReadLock(async () => {
        assertStore(store);
        const transaction = database.transaction(store, 'readonly');
        return runTransaction(transaction, async () =>
          await requestResult(transaction.objectStore(store).getAll()) as T[]
        );
      });
    },
    async get<T extends RecordValue>(store: string, id: string): Promise<T | undefined> {
      assertStore(store);
      return withDatabaseReadLock(async () => {
        assertStore(store);
        const transaction = database.transaction(store, 'readonly');
        return runTransaction(transaction, async () =>
          await requestResult(transaction.objectStore(store).get(id)) as T | undefined
        );
      });
    },
    async put<T extends RecordValue>(store: string, value: T): Promise<void> {
      assertStore(store);
      await withDatabaseMutationLock(async () => {
        const transaction = database.transaction(store, 'readwrite');
        await runTransaction(transaction, async () => {
          await requestResult(transaction.objectStore(store).put(value));
        });
      });
    },
    async putIfAbsent<T extends RecordValue>(store: string, value: T): Promise<boolean> {
      assertStore(store);
      try {
        return await withDatabaseMutationLock(async () => {
          const transaction = database.transaction(store, 'readwrite');
          await runTransaction(transaction, async () => {
            await requestResult(transaction.objectStore(store).add(value));
          });
          return true;
        });
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'ConstraintError') return false;
        throw cause;
      }
    },
    async remove(store: string, id: string): Promise<void> {
      assertStore(store);
      await withDatabaseMutationLock(async () => {
        const transaction = database.transaction(store, 'readwrite');
        await runTransaction(transaction, async () => {
          await requestResult(transaction.objectStore(store).delete(id));
        });
      });
    },
    exportData: () => withDatabaseReadLock(exportDataUnderLock),
    exportDataUnderLock,
    async createRecoverySnapshotUnderLock(): Promise<DatabaseRecoverySnapshot> {
      assertOpen();
      const transaction = database.transaction([...config.stores], 'readonly');
      return runTransaction(transaction, async () => {
        const stores: Record<string, unknown[]> = {};
        await Promise.all(config.stores.map(async (store) => {
          stores[store] = await requestResult(transaction.objectStore(store).getAll()) as RecordValue[];
        }));
        return {
          format: 'personal-ecosystem-recovery-snapshot',
          appId: config.appId,
          databaseName: config.databaseName,
          physicalName: config.databaseName,
          schemaVersion: config.version,
          encrypted: false,
          stores
        };
      });
    },
    validateRestore(input: unknown): void {
      normalizeRestore(input);
    },
    normalizeRestore,
    async restore(input: unknown): Promise<void> {
      await withDatabaseMutationLock(() => restoreUnderLock(input));
    },
    restoreUnderLock,
    async restoreRecoverySnapshotUnderLock(snapshot: DatabaseRecoverySnapshot): Promise<void> {
      assertOpen();
      assertRecoverySnapshot(config, snapshot, false);
      const transaction = createDurableReadwriteTransaction(database, [...config.stores]);
      await runTransaction(transaction, async () => {
        for (const store of config.stores) {
          const objectStore = transaction.objectStore(store);
          await requestResult(objectStore.clear());
          await Promise.all(snapshot.stores[store]!.map((record) => requestResult(objectStore.put(record))));
        }
      });
    },
    close(): void {
      closed = true;
      database.close();
    }
  };
}

export { encryptedDatabaseLockName, encryptedDatabaseName, openEncryptedLocalDatabase } from './encrypted';
export type { EncryptedDatabaseOptions, EncryptedLocalDatabase, EncryptedRecord, EncryptedRecordCodec, KeyProvider, StorageLock } from './encrypted';
export { canonicalJson } from './canonicalJson';
export {
  centralRestoreBarrier,
  clearCentralRestoreBarrier,
  DATABASE_MUTATION_LOCK,
  LOGOUT_BARRIER_STORAGE_KEY,
  markCentralRestoreCommitted,
  markCentralRestoreRecovered,
  LogoutBarrierActiveError,
  RESTORE_BARRIER_STORAGE_KEY,
  RestoreBarrierActiveError,
  logoutBarrierActive,
  setCentralRestoreBarrier,
  SYNC_LOCK,
  withConsistentDatabaseSnapshot,
  withCrossTabDatabaseLock,
  withDatabaseMutationLock,
  withDatabaseReadLock,
  withSyncExcludedForLogout,
  withSyncLock
} from './coordination';
export {
  clearCentralRestoreJournal,
  createCentralRestoreJournal,
  readCentralRestoreJournal,
  updateCentralRestoreJournal,
  type CentralRestoreJournal,
  type StoredCentralRestoreJournal
} from './restoreJournal';
export { restoreDatabaseRecoverySnapshotUnderLock } from './recoverySnapshots';
