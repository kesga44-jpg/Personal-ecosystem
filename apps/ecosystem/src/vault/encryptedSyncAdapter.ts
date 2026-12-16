import {
  openEncryptedLocalDatabase,
  type EncryptedLocalDatabase,
  type KeyProvider,
  type LocalDatabaseConfig,
  type RecordValue
} from '@ecosystem/storage';
import { decryptRecord, encryptRecord, randomItemId } from './crypto';
import type { LocalAdapter, LocalRecord } from './sync';

const codec = { encryptRecord, decryptRecord, randomItemId };

function decodeId(id: string): [string, string] {
  let value: unknown;
  try {
    value = JSON.parse(id) as unknown;
  } catch {
    throw new Error('Ongeldige lokale syncidentiteit.');
  }
  if (!Array.isArray(value) || value.length !== 2 ||
      typeof value[0] !== 'string' || typeof value[1] !== 'string' || !value[1] ||
      JSON.stringify(value) !== id) {
    throw new Error('Ongeldige lokale syncidentiteit.');
  }
  return [value[0], value[1]];
}

function recordValue(value: unknown, id: string): RecordValue | null {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      !('id' in value) || value.id !== id) {
    throw new Error('Syncinhoud hoort niet bij het lokale record.');
  }
  return value as RecordValue;
}

/** Alleen module-records; kleine versleutelde browserwaarden en syncboekhouding vallen hier nog buiten. */
export async function openEncryptedSyncAdapter(
  configs: readonly LocalDatabaseConfig[],
  keyProvider: KeyProvider
): Promise<LocalAdapter & { close(): void }> {
  if (!configs.length || new Set(configs.map((config) => config.appId)).size !== configs.length ||
      new Set(configs.map((config) => config.databaseName)).size !== configs.length ||
      configs.some((config) => !/^[a-z][a-z0-9-]{0,39}$/.test(config.appId))) {
    throw new Error('Sync vereist unieke databases en geldige, unieke module-ID’s.');
  }
  const databases = new Map<string, { config: LocalDatabaseConfig; database: EncryptedLocalDatabase }>();
  try {
    for (const config of configs) {
      databases.set(config.appId, { config, database: await openEncryptedLocalDatabase(config, { keyProvider, codec }) });
    }
  } catch (cause) {
    for (const { database } of databases.values()) database.close();
    throw cause;
  }

  function target(record: LocalRecord): { database: EncryptedLocalDatabase; store: string; id: string; value: RecordValue | null } {
    const module = databases.get(record.module);
    if (!module) throw new Error('Onbekende syncmodule.');
    const [store, id] = decodeId(record.id);
    if (!module.config.stores.includes(store)) throw new Error('Onbekende store voor syncmodule.');
    const value = recordValue(record.value, id);
    if (value) module.config.validateIncomingRecord?.(store, value);
    return { database: module.database, store, id, value };
  }

  return {
    async list() {
      const records: LocalRecord[] = [];
      for (const [module, { config, database }] of databases) {
        for (const store of config.stores) {
          for (const value of await database.list(store)) {
            records.push({ module, id: JSON.stringify([store, value.id]), value });
          }
        }
      }
      return records;
    },
    async apply(record) {
      const { database, store, id, value } = target(record);
      if (value === null) await database.remove(store, id);
      else await database.put(store, value);
    },
    async applyIfUnchanged(record, expectedValue) {
      const { database, store, id, value } = target(record);
      return database.compareAndSet(store, id, recordValue(expectedValue, id), value);
    },
    close() {
      for (const { database } of databases.values()) database.close();
    }
  };
}
