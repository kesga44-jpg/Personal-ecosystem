// A structured clone preserves non-extractability. Never serialize key bytes or credentials.
export const CONTINUITY_DB = 'personal-ecosystem-session-key';

interface Entry {
  key: CryptoKey;
  binding: string;
  lastActive: number;
}

async function transaction<T>(action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(CONTINUITY_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('session');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('session', 'readwrite');
      tx.onabort = () => reject(tx.error);
      const request = action(tx.objectStore('session'));
      tx.oncomplete = () => resolve(request.result);
    });
  } finally {
    db.close();
  }
}

export async function remember(binding: string, key: CryptoKey) {
  if (!binding || key.extractable || key.algorithm.name !== 'AES-GCM') return;
  await transaction((store) => store.put({ binding, key, lastActive: Date.now() } satisfies Entry, 1));
}

export async function recall(binding: string, minutes: number): Promise<CryptoKey | undefined> {
  const entry: Entry | undefined = await transaction((store) => store.get(1));
  if (!entry || !binding || entry.binding !== binding || entry.key.extractable) return;
  const age = Date.now() - entry.lastActive;
  if (age >= 0 && age < minutes * 60_000) return entry.key;
}

export async function forget() {
  await transaction((store) => store.clear());
}
