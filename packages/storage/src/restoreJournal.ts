import type { DatabaseRecoverySnapshot } from './index';
import { createDurableReadwriteTransaction } from './durableTransaction';

const JOURNAL_DATABASE = 'personal-ecosystem-central-restore-journal';
const JOURNAL_VERSION = 1;
const ACTIVE_OPERATION = 'active';

export interface CentralRestoreJournal {
  id: string;
  operationId: string;
  createdAt: string;
  phase: 'applying' | 'recovering';
  modules: string[];
  completedModules: string[];
}

export interface StoredCentralRestoreJournal {
  operation: CentralRestoreJournal;
  snapshots: DatabaseRecoverySnapshot[];
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Hersteljournaal kon niet worden gelezen.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Hersteljournaaltransactie is afgebroken.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Hersteljournaaltransactie is mislukt.'));
  });
}

async function openJournal(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is niet beschikbaar; herstel is geblokkeerd.');
  const request = indexedDB.open(JOURNAL_DATABASE, JOURNAL_VERSION);
  request.onupgradeneeded = () => {
    const database = request.result;
    if (!database.objectStoreNames.contains('operations')) database.createObjectStore('operations', { keyPath: 'id' });
    if (!database.objectStoreNames.contains('snapshots')) database.createObjectStore('snapshots', { keyPath: 'appId' });
  };
  return requestResult(request);
}

function validateOperation(value: unknown): CentralRestoreJournal {
  if (!value || typeof value !== 'object') throw new Error('Het hersteljournaal is beschadigd; de app blijft geblokkeerd.');
  const operation = value as Partial<CentralRestoreJournal>;
  if (
    operation.id !== ACTIVE_OPERATION ||
    typeof operation.operationId !== 'string' ||
    !operation.operationId ||
    typeof operation.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(operation.createdAt)) ||
    (operation.phase !== 'applying' && operation.phase !== 'recovering') ||
    !Array.isArray(operation.modules) ||
    operation.modules.length === 0 ||
    operation.modules.some((id) => typeof id !== 'string' || !id) ||
    new Set(operation.modules).size !== operation.modules.length ||
    !Array.isArray(operation.completedModules) ||
    operation.completedModules.some((id) => !operation.modules!.includes(id)) ||
    new Set(operation.completedModules).size !== operation.completedModules.length
  ) {
    throw new Error('Het hersteljournaal is ongeldig; de app blijft geblokkeerd.');
  }
  return operation as CentralRestoreJournal;
}

function validateSnapshot(value: unknown): DatabaseRecoverySnapshot {
  if (!value || typeof value !== 'object') throw new Error('Een herstelmomentopname ontbreekt of is beschadigd.');
  const snapshot = value as Partial<DatabaseRecoverySnapshot>;
  if (
    snapshot.format !== 'personal-ecosystem-recovery-snapshot' ||
    typeof snapshot.appId !== 'string' ||
    typeof snapshot.databaseName !== 'string' ||
    typeof snapshot.physicalName !== 'string' ||
    !Number.isInteger(snapshot.schemaVersion) ||
    (snapshot.schemaVersion ?? 0) < 1 ||
    typeof snapshot.encrypted !== 'boolean' ||
    !snapshot.stores ||
    typeof snapshot.stores !== 'object' ||
    Array.isArray(snapshot.stores) ||
    (snapshot.encrypted
      ? snapshot.physicalName !== `${snapshot.databaseName}-encrypted`
      : snapshot.physicalName !== snapshot.databaseName) ||
    Object.values(snapshot.stores).some((records) => !Array.isArray(records))
  ) {
    throw new Error('Een herstelmomentopname is ongeldig; de app blijft geblokkeerd.');
  }
  return snapshot as DatabaseRecoverySnapshot;
}

export async function createCentralRestoreJournal(
  operation: Omit<CentralRestoreJournal, 'id' | 'completedModules'>,
  snapshots: readonly DatabaseRecoverySnapshot[]
): Promise<void> {
  validateOperation({ ...operation, id: ACTIVE_OPERATION, completedModules: [] });
  if (
    snapshots.length !== operation.modules.length ||
    snapshots.some((snapshot) => !operation.modules.includes(snapshot.appId)) ||
    new Set(snapshots.map((snapshot) => snapshot.appId)).size !== snapshots.length
  ) {
    throw new Error('De herstelmomentopnamen komen niet overeen met de modules in het journaal.');
  }
  snapshots.forEach(validateSnapshot);
  const database = await openJournal();
  try {
    const transaction = createDurableReadwriteTransaction(database, ['operations', 'snapshots']);
    const done = transactionDone(transaction);
    const operations = transaction.objectStore('operations');
    const snapshotStore = transaction.objectStore('snapshots');
    try {
      const current = await requestResult(operations.get(ACTIVE_OPERATION));
      const existingSnapshots = await requestResult(snapshotStore.getAll());
      if (current || existingSnapshots.length) throw new Error('Er staat al een herstelactie open; voer eerst herstel uit.');
      const journal: CentralRestoreJournal = { ...operation, id: ACTIVE_OPERATION, completedModules: [] };
      await requestResult(operations.add(journal));
      for (const snapshot of snapshots) {
        await requestResult(snapshotStore.add(snapshot));
      }
      await done;
    } catch (cause) {
      try { transaction.abort(); } catch { /* The transaction may already have aborted. */ }
      await done.catch(() => undefined);
      throw cause;
    }
  } finally {
    database.close();
  }
}
export async function readCentralRestoreJournal(): Promise<StoredCentralRestoreJournal | null> {
  const database = await openJournal();
  try {
    const transaction = database.transaction(['operations', 'snapshots'], 'readonly');
    const done = transactionDone(transaction);
    const operationRequest = requestResult(transaction.objectStore('operations').get(ACTIVE_OPERATION));
    const snapshotsRequest = requestResult(transaction.objectStore('snapshots').getAll());
    const [operationValue, snapshotValues] = await Promise.all([operationRequest, snapshotsRequest]);
    await done;
    if (operationValue === undefined) {
      if (snapshotValues.length) throw new Error('Er zijn losse herstelmomentopnamen; de app blijft geblokkeerd.');
      return null;
    }
    const operation = validateOperation(operationValue);
    const snapshots = snapshotValues.map(validateSnapshot);
    if (
      snapshots.length !== operation.modules.length ||
      snapshots.some((snapshot) => !operation.modules.includes(snapshot.appId)) ||
      new Set(snapshots.map((snapshot) => snapshot.appId)).size !== snapshots.length
    ) {
      throw new Error('Het hersteljournaal mist momentopnamen; de app blijft geblokkeerd.');
    }
    return { operation, snapshots };
  } finally {
    database.close();
  }
}
*** End of File
export async function updateCentralRestoreJournal(
  operation: CentralRestoreJournal
): Promise<void> {
  const database = await openJournal();
  try {
    const transaction = createDurableReadwriteTransaction(database, 'operations');
    const done = transactionDone(transaction);
    try {
      const current = validateOperation(await requestResult(transaction.objectStore('operations').get(ACTIVE_OPERATION)));
      if (current.operationId !== operation.operationId || current.modules.join('\0') !== operation.modules.join('\0')) {
        throw new Error('Het hersteljournaal is gewijzigd; de herstelactie is geblokkeerd.');
      }
      await requestResult(transaction.objectStore('operations').put(validateOperation(operation)));
      await done;
    } catch (cause) {
      try { transaction.abort(); } catch { /* The transaction may already have aborted. */ }
      await done.catch(() => undefined);
      throw cause;
    }
  } finally {
    database.close();
  }
}

export async function clearCentralRestoreJournal(operationId: string): Promise<void> {
  const database = await openJournal();
  try {
    const transaction = createDurableReadwriteTransaction(database, ['operations', 'snapshots']);
    const done = transactionDone(transaction);
    try {
      const current = await requestResult(transaction.objectStore('operations').get(ACTIVE_OPERATION));
      if (current !== undefined && validateOperation(current).operationId !== operationId) {
        throw new Error('Het hersteljournaal hoort bij een andere herstelactie.');
      }
      transaction.objectStore('operations').delete(ACTIVE_OPERATION);
      transaction.objectStore('snapshots').clear();
      await done;
    } catch (cause) {
      try { transaction.abort(); } catch { /* The transaction may already have aborted. */ }
      await done.catch(() => undefined);
      throw cause;
    }
  } finally {
    database.close();
  }
}
