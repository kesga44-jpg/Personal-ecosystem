import type { DatabaseRecoverySnapshot } from './index';
import { createDurableReadwriteTransaction } from './durableTransaction';

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Herstelmomentopname kon niet worden gelezen.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Hersteltransactie is afgebroken.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Hersteltransactie is mislukt.'));
  });
}

function validateSnapshot(snapshot: DatabaseRecoverySnapshot): void {
  if (
    snapshot.format !== 'personal-ecosystem-recovery-snapshot' ||
    !snapshot.appId ||
    !snapshot.databaseName ||
    snapshot.physicalName !== (snapshot.encrypted ? `${snapshot.databaseName}-encrypted` : snapshot.databaseName) ||
    !Number.isInteger(snapshot.schemaVersion) ||
    snapshot.schemaVersion < 1 ||
    !snapshot.stores ||
    Object.keys(snapshot.stores).length === 0 ||
    Object.values(snapshot.stores).some((records) => !Array.isArray(records))
  ) {
    throw new Error('De herstelmomentopname is ongeldig; herstel is geblokkeerd.');
  }
  for (const [store, records] of Object.entries(snapshot.stores)) {
    const keyField = snapshot.encrypted ? 'itemId' : 'id';
    const ids = records.map((record) =>
      record && typeof record === 'object' ? (record as Record<string, unknown>)[keyField] : undefined
    );
    if (ids.some((id) => typeof id !== 'string' || id.length === 0) || new Set(ids).size !== ids.length) {
      throw new Error(`Herstelmomentopname "${store}" heeft ongeldige of dubbele record-ID's.`);
    }
    if (
      snapshot.encrypted &&
      records.some((record) => {
        const envelope = record as Record<string, unknown>;
        return envelope.module !== snapshot.appId ||
          !Number.isInteger(envelope.version) ||
          typeof envelope.iv !== 'string' ||
          typeof envelope.ciphertext !== 'string' ||
          typeof envelope.deleted !== 'boolean';
      })
    ) {
      throw new Error(`Herstelmomentopname "${store}" bevat een ongeldige versleutelde envelop.`);
    }
  }
}

async function openSnapshotDatabase(snapshot: DatabaseRecoverySnapshot): Promise<IDBDatabase> {
  const request = indexedDB.open(snapshot.physicalName, snapshot.schemaVersion);
  request.onupgradeneeded = () => {
    const database = request.result;
    for (const store of Object.keys(snapshot.stores)) {
      if (!database.objectStoreNames.contains(store)) {
        database.createObjectStore(store, { keyPath: snapshot.encrypted ? 'itemId' : 'id' });
      }
    }
  };
  const database = await requestResult(request);
  const actualStores = [...database.objectStoreNames].sort();
  const expectedStores = Object.keys(snapshot.stores).sort();
  if (
    database.version !== snapshot.schemaVersion ||
    actualStores.length !== expectedStores.length ||
    actualStores.some((store, index) => store !== expectedStores[index]) ||
    expectedStores.some((store) =>
      database.transaction(store, 'readonly').objectStore(store).keyPath !== (snapshot.encrypted ? 'itemId' : 'id')
    )
  ) {
    database.close();
    throw new Error(`Database "${snapshot.appId}" heeft een ander schema dan het herstelde snapshot.`);
  }
  return database;
}

async function readDatabaseSnapshot(
  database: IDBDatabase,
  descriptor: DatabaseRecoverySnapshot
): Promise<DatabaseRecoverySnapshot> {
  const transaction = database.transaction(Object.keys(descriptor.stores), 'readonly');
  const done = transactionDone(transaction);
  const stores: Record<string, unknown[]> = {};
  const reads = Object.keys(descriptor.stores).map(async (store) => {
    stores[store] = await requestResult(transaction.objectStore(store).getAll());
  });
  await Promise.all(reads);
  await done;
  return { ...descriptor, stores };
}

/** Recovery path for startup: restores raw records and needs no decryption key. Caller holds the mutation lock. */
export async function restoreDatabaseRecoverySnapshotUnderLock(snapshot: DatabaseRecoverySnapshot): Promise<void> {
  validateSnapshot(snapshot);
  const database = await openSnapshotDatabase(snapshot);
  try {
    const transaction = createDurableReadwriteTransaction(database, Object.keys(snapshot.stores));
    const done = transactionDone(transaction);
    try {
      for (const [store, records] of Object.entries(snapshot.stores)) {
        const objectStore = transaction.objectStore(store);
        await requestResult(objectStore.clear());
        await Promise.all(records.map((record) => requestResult(objectStore.put(record))));
      }
      await done;
    } catch (cause) {
      try { transaction.abort(); } catch { /* The transaction may already have aborted. */ }
      await done.catch(() => undefined);
      throw cause;
    }
    const restored = await readDatabaseSnapshot(database, snapshot);
    for (const store of Object.keys(snapshot.stores)) {
      if (JSON.stringify(restored.stores[store]) !== JSON.stringify(snapshot.stores[store])) {
        throw new Error(`Database "${snapshot.appId}", store "${store}", wijkt af na herstel.`);
      }
    }
    if (snapshot.encrypted && typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(`pe-storage:${snapshot.physicalName}`);
      channel.postMessage('restored');
      channel.close();
    }
  } finally {
    database.close();
  }
}
