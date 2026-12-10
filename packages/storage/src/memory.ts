import { assertRecoverySnapshot, validateLocalExport, type DatabaseRecoverySnapshot, type LocalDatabase, type LocalDatabaseConfig, type LocalExport, type RecordValue } from './index';

/**
 * Testadapter: dezelfde `LocalDatabase`-interface in het geheugen, zonder IndexedDB, voor tests met synthetische data.
 * Nooit voor productie: niets wordt bewaard na het sluiten.
 */
export function createMemoryDatabase(config: LocalDatabaseConfig): LocalDatabase {
  const stores = new Map<string, Map<string, RecordValue>>(config.stores.map((store) => [store, new Map()]));
  let closed = false;
  const table = (store: string) => {
    if (closed) throw new Error('Local database is closed.');
    const found = stores.get(store);
    if (!found) throw new Error(`Storage "${store}" does not belong to ${config.appId}.`);
    return found;
  };
  const exportData = async (): Promise<LocalExport> => {
    if (closed) throw new Error('Local database is closed.');
    return {
      format: 'personal-ecosystem-local-data',
      appId: config.appId,
      schemaVersion: config.version,
      exportedAt: new Date().toISOString(),
      stores: Object.fromEntries(config.stores.map((store) => [store, [...stores.get(store)!.values()].map((record) => structuredClone(record))]))
    };
  };
  const replaceAll = (source: Record<string, unknown[]>) => {
    for (const store of config.stores) {
      const next = new Map<string, RecordValue>();
      for (const record of source[store]!) next.set((record as RecordValue).id, structuredClone(record as RecordValue));
      stores.set(store, next);
    }
  };
  const normalizeRestore = (input: unknown): LocalExport => validateLocalExport(config, input);
  const restoreUnderLock = async (input: unknown): Promise<void> => {
    if (closed) throw new Error('Local database is closed.');
    replaceAll(normalizeRestore(input).stores);
  };
  return {
    appId: config.appId,
    schemaVersion: config.version,
    async list<T extends RecordValue>(store: string) {
      return [...table(store).values()].map((record) => structuredClone(record) as T);
    },
    async get<T extends RecordValue>(store: string, id: string) {
      const record = table(store).get(id);
      return record ? structuredClone(record) as T : undefined;
    },
    async put<T extends RecordValue>(store: string, value: T) {
      table(store).set(value.id, structuredClone(value));
    },
    async putIfAbsent<T extends RecordValue>(store: string, value: T) {
      const records = table(store);
      if (records.has(value.id)) return false;
      records.set(value.id, structuredClone(value));
      return true;
    },
    async remove(store: string, id: string) {
      table(store).delete(id);
    },
    exportData,
    exportDataUnderLock: exportData,
    async createRecoverySnapshotUnderLock(): Promise<DatabaseRecoverySnapshot> {
      const { stores: snapshotStores } = await exportData();
      return { format: 'personal-ecosystem-recovery-snapshot', appId: config.appId, databaseName: config.databaseName, physicalName: config.databaseName, schemaVersion: config.version, encrypted: false, stores: snapshotStores };
    },
    normalizeRestore,
    validateRestore(input) {
      normalizeRestore(input);
    },
    restore: restoreUnderLock,
    restoreUnderLock,
    async restoreRecoverySnapshotUnderLock(snapshot) {
      if (closed) throw new Error('Local database is closed.');
      assertRecoverySnapshot(config, snapshot, false);
      replaceAll(snapshot.stores);
    },
    close() {
      closed = true;
    }
  };
}
