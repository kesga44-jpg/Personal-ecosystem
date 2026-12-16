import { databaseConfig as hubConfig } from '@ecosystem/hub/App';
import { databaseConfig as sportConfig } from '@ecosystem/sportapp/App';
import { databaseConfig as sidequestConfig } from '@ecosystem/sidequest/App';
import {
  encryptedDatabaseName,
  LOGOUT_BARRIER_STORAGE_KEY,
  withCrossTabDatabaseLock,
  withSyncExcludedForLogout,
  type LocalDatabaseConfig
} from '@ecosystem/storage';
import type { LogoutBarrier, LogoutBarrierPhase } from './lifecycle';
import { decryptRecord, encryptRecord, MIN_ITERATIONS, type VaultRecord, type WrappedKey } from './crypto';
import { DEFAULT_INACTIVITY_TIMEOUT_MINUTES, MAX_INACTIVITY_TIMEOUT_MINUTES, MIN_INACTIVITY_TIMEOUT_MINUTES } from './session';
import { databaseConfig as lichaamConfig } from '../modules/lichaam/storage';
import { databaseConfig as dagboekConfig } from '../modules/dagboek/storage';
import { databaseConfig as voedingConfig } from '../modules/voeding/storage';
import { databaseConfig as krachtConfig } from '../modules/kracht/storage';
import { databaseConfig as duurConfig } from '../modules/duur/storage';
import { databaseConfig as groeiConfig } from '../modules/groei/storage';
import { databaseConfig as financienConfig } from '../modules/financien/storage';
import { MODULE_IDS, type BackupModuleId } from '../backup';
import { FORM_CONCEPT_KEYS } from '../formConceptKeys';
import { SYNC_JOURNAL_DATABASE_NAME } from './syncJournalConfig';

export const PERSONAL_ECOSYSTEM_DATABASE_CONFIGS: Readonly<Record<BackupModuleId, LocalDatabaseConfig>> = {
  hub: hubConfig,
  sport: sportConfig,
  sidequest: sidequestConfig,
  lichaam: lichaamConfig,
  dagboek: dagboekConfig,
  voeding: voedingConfig,
  kracht: krachtConfig,
  duur: duurConfig,
  groei: groeiConfig,
  financien: financienConfig
};

// A structured clone preserves non-extractability. Never serialize key bytes or credentials.
export const CONTINUITY_DB = 'personal-ecosystem-session-key';

export const ACTIVITY_KEY = 'personal-ecosystem.vault.activity';


interface ContinuityEntry {
  key: CryptoKey;
  binding: string;
  id: string;
  allowPersistentUnlock?: boolean;
}

async function continuityTransaction<T>(action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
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

export async function remember(binding: string, key: CryptoKey, minutes = loadInactivityMinutes()) {
  if (!binding || key.extractable || key.algorithm.name !== 'AES-GCM') return;
  // Other tabs can keep reporting activity for this exact vault/session.
  const active = await activeEntry(binding, minutes);
  if (active) {
    if (Boolean(active.allowPersistentUnlock) !== (minutes === 0)) {
      await continuityTransaction((store) => store.put({ ...active, allowPersistentUnlock: minutes === 0 }, 1));
    }
    touch(active.id);
    return active.id;
  }
  const id = crypto.randomUUID();
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify({ id, time: Date.now() }));
  await continuityTransaction((store) => store.put({ binding, key, id, allowPersistentUnlock: minutes === 0 } satisfies ContinuityEntry, 1));
  return id;
}

export async function recall(binding: string, minutes: number): Promise<CryptoKey | undefined> {
  return (await activeEntry(binding, minutes))?.key;
}

async function activeEntry(binding: string, minutes: number) {
  const entry: ContinuityEntry | undefined = await continuityTransaction((store) => store.get(1));
  if (!entry || !binding || entry.binding !== binding || entry.key.extractable) return;
  const window = minutes === 0 && !entry.allowPersistentUnlock ? DEFAULT_INACTIVITY_TIMEOUT_MINUTES : minutes;
  if (hasRecentActivity(entry.id, window)) return entry;
}

export function hasRecentActivity(id: string | undefined, minutes: number): boolean {
  const activity = readActivity();
  if (!activity || activity.id !== id) return false;
  const age = Date.now() - activity.time;
  return age >= 0 && (minutes === 0 || age < minutes * 60_000);
}

function readActivity(): { id: string; time: number } | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(ACTIVITY_KEY) ?? 'null');
    if (typeof value?.id === 'string' && Number.isSafeInteger(value.time)) return value;
  } catch { /* Missing or unavailable storage disables automatic unlock. */ }
}

export function touch(id: string) {
  if (readActivity()?.id !== id) return;
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify({ id, time: Date.now() }));
  } catch { /* Keep the previous, shorter window. */ }
}

// An old tab must not invalidate a newer session during a delayed idle timeout.
export async function expireIdleActivity(id: string | undefined, minutes: number) {
  if (!id || readActivity()?.id !== id || hasRecentActivity(id, minutes)) return;
  await forget();
}

export async function forget() {
  localStorage.removeItem(ACTIVITY_KEY);
  await continuityTransaction((store) => store.clear());
}

export const PERSONAL_ECOSYSTEM_DATABASE_NAMES = [...MODULE_IDS.flatMap((id) => {
  const name = PERSONAL_ECOSYSTEM_DATABASE_CONFIGS[id].databaseName;
  return [name, encryptedDatabaseName(name)];
}), SYNC_JOURNAL_DATABASE_NAME, CONTINUITY_DB];

/** PE-waarden die in de kluisbuild versleuteld worden bewaard (zie `../localValues.ts`). */
export const SEALABLE_LOCAL_VALUE_KEYS = [
  'personal-ecosystem.hub.preferences',
  'personal-ecosystem.backup.last-export',
  'personal-ecosystem.reminders.settings',
  'personal-ecosystem.kracht.concept',
  'personal-ecosystem.dashboard.layout',
  'personal-ecosystem.dashboard.weather-location',
  'personal-ecosystem.dagboek.concept',
  'personal-ecosystem.notion-import.profiles',
  ...FORM_CONCEPT_KEYS
] as const;
export const SEALED_VALUE_PREFIX = 'personal-ecosystem.sealed.';

export const PERSONAL_ECOSYSTEM_LOCAL_STORAGE_KEYS = [
  ...SEALABLE_LOCAL_VALUE_KEYS,
  ...SEALABLE_LOCAL_VALUE_KEYS.map((key) => `${SEALED_VALUE_PREFIX}${key}`),
  'personal-ecosystem.vault.record',
  'personal-ecosystem.vault.settings',
  'personal-ecosystem.vault.owner',
  ACTIVITY_KEY
] as const;

export interface LocalDataDeletionAdapters {
  indexedDB: Pick<IDBFactory, 'deleteDatabase'>;
  localStorage: Pick<Storage, 'removeItem'>;
  databaseNames: readonly string[];
  localStorageKeys: readonly string[];
  onDatabaseBlocked?: (name: string) => void | Promise<void>;
}

export interface LocalDataDeletionReport {
  deletedDatabases: string[];
  deletedLocalStorageKeys: string[];
}

export class LocalDataDeletionError extends Error {
  constructor(
    readonly report: LocalDataDeletionReport,
    readonly failedDatabases: { name: string; reason: string }[],
    readonly failedLocalStorageKeys: { name: string; reason: string }[],
    readonly failedNotifications: { name: string; reason: string }[] = []
  ) {
    super(
      `Lokale PE-wisactie niet volledig bevestigd. Databasefouten: ${failedDatabases.map(({ name, reason }) => `${name} (${reason})`).join(', ') || 'geen'}; ` +
      `browseropslagfouten: ${failedLocalStorageKeys.map(({ name, reason }) => `${name} (${reason})`).join(', ') || 'geen'}; ` +
      `meldingsfouten: ${failedNotifications.map(({ name, reason }) => `${name} (${reason})`).join(', ') || 'geen'}.`
    );
    this.name = 'LocalDataDeletionError';
  }
}

function deleteDatabase(
  factory: Pick<IDBFactory, 'deleteDatabase'>,
  name: string,
  notifyBlocked: () => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = factory.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`IndexedDB kon "${name}" niet verwijderen.`));
    request.onblocked = notifyBlocked;
  });
}

export async function deletePersonalEcosystemLocalData(
  adapters: LocalDataDeletionAdapters = {
    indexedDB: globalThis.indexedDB,
    localStorage: globalThis.localStorage,
    databaseNames: PERSONAL_ECOSYSTEM_DATABASE_NAMES,
    localStorageKeys: PERSONAL_ECOSYSTEM_LOCAL_STORAGE_KEYS
  }
): Promise<LocalDataDeletionReport> {
  if (!adapters.indexedDB || !adapters.localStorage) {
    throw new Error('Lokale PE-opslag is niet beschikbaar; gegevens zijn niet bevestigd verwijderd.');
  }

  return withCrossTabDatabaseLock(() => deletePersonalEcosystemLocalDataWithinLock(adapters));
}

/**
 * Same wipe, for a caller that already holds the cross-tab mutation lock (the logout barrier).
 * Web Locks are not re-entrant, so this variant must not request the lock again.
 */
export async function deletePersonalEcosystemLocalDataWithinLock(adapters: LocalDataDeletionAdapters): Promise<LocalDataDeletionReport> {
  if (!adapters.indexedDB || !adapters.localStorage) {
    throw new Error('Lokale PE-opslag is niet beschikbaar; gegevens zijn niet bevestigd verwijderd.');
  }
  const report: LocalDataDeletionReport = { deletedDatabases: [], deletedLocalStorageKeys: [] };
  const failedDatabases: { name: string; reason: string }[] = [];
  const failedLocalStorageKeys: { name: string; reason: string }[] = [];
  const failedNotifications: { name: string; reason: string }[] = [];
  const notifications: Promise<void>[] = [];

  for (const name of adapters.databaseNames) {
    try {
      await deleteDatabase(adapters.indexedDB, name, () => {
        notifications.push(Promise.resolve()
          .then(() => adapters.onDatabaseBlocked?.(name))
          .catch((cause: unknown) => {
            failedNotifications.push({ name, reason: cause instanceof Error ? cause.message : 'Onbekende fout' });
          }));
      });
      report.deletedDatabases.push(name);
    } catch (cause) {
      failedDatabases.push({ name, reason: cause instanceof Error ? cause.message : 'Onbekende fout' });
    }
  }

  for (const key of adapters.localStorageKeys) {
    try {
      adapters.localStorage.removeItem(key);
      report.deletedLocalStorageKeys.push(key);
    } catch (cause) {
      failedLocalStorageKeys.push({ name: key, reason: cause instanceof Error ? cause.message : 'Onbekende fout' });
    }
  }

  await Promise.all(notifications);
  if (failedDatabases.length || failedLocalStorageKeys.length || failedNotifications.length) {
    throw new LocalDataDeletionError(report, failedDatabases, failedLocalStorageKeys, failedNotifications);
  }
  return report;
}

export const defaultLocalDataDeletionAdapters = (): LocalDataDeletionAdapters => ({
  indexedDB: globalThis.indexedDB,
  localStorage: globalThis.localStorage,
  databaseNames: PERSONAL_ECOSYSTEM_DATABASE_NAMES,
  localStorageKeys: PERSONAL_ECOSYSTEM_LOCAL_STORAGE_KEYS
});

interface StoredBarrier {
  phase: LogoutBarrierPhase;
  startedAt: string;
}

/** Browser barrier: Web Locks shared by all tabs plus the marker the storage adapters check. */
export function browserLogoutBarrier(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = globalThis.localStorage): LogoutBarrier {
  return {
    withSyncExcluded: withSyncExcludedForLogout,
    withMutationsExcluded: withCrossTabDatabaseLock,
    read() {
      const raw = storage.getItem(LOGOUT_BARRIER_STORAGE_KEY);
      if (raw == null) return null;
      try {
        const phase = (JSON.parse(raw) as Partial<StoredBarrier>).phase;
        return phase === 'cleared' ? 'cleared' : 'clearing';
      } catch {
        return 'clearing';
      }
    },
    write(phase) {
      const current = storage.getItem(LOGOUT_BARRIER_STORAGE_KEY);
      let startedAt = new Date().toISOString();
      try {
        if (current) startedAt = (JSON.parse(current) as StoredBarrier).startedAt ?? startedAt;
      } catch { /* een beschadigde markering wordt overschreven */ }
      storage.setItem(LOGOUT_BARRIER_STORAGE_KEY, JSON.stringify({ phase, startedAt } satisfies StoredBarrier));
      if (storage.getItem(LOGOUT_BARRIER_STORAGE_KEY) == null) throw new Error('De afmeldmarkering kon niet worden opgeslagen.');
    },
    clear() {
      storage.removeItem(LOGOUT_BARRIER_STORAGE_KEY);
    }
  };
}

/* ---------- Kluisrecord en instellingen op dit apparaat (ADR 0031 § 2, ADR 0029 § 1) ---------- */

/**
 * Het kluisrecord bevat alleen gezouten, ingepakte sleutels en geen geheimen (zie `VaultRecord`);
 * het staat lokaal zodat de kluis ook offline te openen is. De gegevenssleutel zelf staat hier nooit.
 */
export const VAULT_RECORD_KEY = 'personal-ecosystem.vault.record';
export const VAULT_SETTINGS_KEY = 'personal-ecosystem.vault.settings';

export function subscribeToVaultStorage(listener: (key: string | null) => void): () => void {
  const receive = (event: StorageEvent) => {
    if (event.storageArea === localStorage) listener(event.key);
  };
  window.addEventListener('storage', receive);
  return () => window.removeEventListener('storage', receive);
}

function isWrappedKey(value: unknown): value is WrappedKey {
  return !!value && typeof value === 'object' && typeof (value as WrappedKey).iv === 'string' && typeof (value as WrappedKey).wrapped === 'string';
}

export function parseVaultRecord(value: unknown): VaultRecord {
  const record = value as Partial<VaultRecord> | null;
  if (
    !record || typeof record !== 'object' ||
    record.format !== 1 || record.kdf !== 'PBKDF2-SHA-256' ||
    !Number.isInteger(record.iterations) || (record.iterations ?? 0) < MIN_ITERATIONS ||
    typeof record.passwordSalt !== 'string' || typeof record.recoverySalt !== 'string' ||
    !isWrappedKey(record.wrappedByPassword) || !isWrappedKey(record.wrappedByRecovery)
  ) {
    throw new Error('Het kluisrecord op dit apparaat is ongeldig.');
  }
  const { format, kdf, iterations, passwordSalt, recoverySalt, wrappedByPassword, wrappedByRecovery } = record as VaultRecord;
  return { format, kdf, iterations, passwordSalt, recoverySalt, wrappedByPassword: { ...wrappedByPassword }, wrappedByRecovery: { ...wrappedByRecovery } };
}

export function loadVaultRecord(storage: Pick<Storage, 'getItem'> = globalThis.localStorage): VaultRecord | null {
  const raw = storage.getItem(VAULT_RECORD_KEY);
  if (raw === null) return null;
  return parseVaultRecord(JSON.parse(raw));
}

export function saveVaultRecord(record: VaultRecord, storage: Pick<Storage, 'setItem' | 'getItem'> = globalThis.localStorage): void {
  const clean = parseVaultRecord(record);
  storage.setItem(VAULT_RECORD_KEY, JSON.stringify(clean));
  if (storage.getItem(VAULT_RECORD_KEY) === null) throw new Error('Het kluisrecord kon niet worden opgeslagen.');
}

export function loadInactivityMinutes(storage: Pick<Storage, 'getItem'> = globalThis.localStorage): number {
  try {
    const saved = storage.getItem(VAULT_SETTINGS_KEY);
    if (saved === null) return 0;
    const minutes = (JSON.parse(saved) as { inactivityMinutes?: unknown }).inactivityMinutes;
    return minutes === 0 || (Number.isInteger(minutes) && (minutes as number) >= MIN_INACTIVITY_TIMEOUT_MINUTES && (minutes as number) <= MAX_INACTIVITY_TIMEOUT_MINUTES)
      ? minutes as number
      : DEFAULT_INACTIVITY_TIMEOUT_MINUTES;
  } catch {
    return DEFAULT_INACTIVITY_TIMEOUT_MINUTES;
  }
}

export function saveInactivityMinutes(minutes: number, storage: Pick<Storage, 'setItem'> = globalThis.localStorage): void {
  storage.setItem(VAULT_SETTINGS_KEY, JSON.stringify({ inactivityMinutes: minutes }));
}

/* ---------- Versleutelde kleine waarden (ADR 0031 § 1) ---------- */

const SEALED_MODULE = 'local-values';

export interface SealedValues {
  get(key: string): string | null;
  set(key: string, value: string | null): void;
  /** Wacht tot alle versleutelde writes klaar zijn; gooit als er één mislukte. */
  flush(): Promise<void>;
}

/**
 * Ontsleutelt de versleutelde PE-waarden naar het geheugen en versleutelt eerst nog onversleutelde
 * waarden (daarna wordt de onversleutelde kopie verwijderd). Schrijven werkt het geheugen direct bij en
 * versleutelt op de achtergrond, met een nieuwe IV per write; `flush` wacht daarop vóór vergrendelen.
 */
export async function openSealedValues(getKey: () => CryptoKey, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = globalThis.localStorage): Promise<SealedValues> {
  const values = new Map<string, string>();
  const keys = new Set<string>(SEALABLE_LOCAL_VALUE_KEYS);
  const seal = async (key: string, value: string | null) => {
    if (value === null) {
      storage.removeItem(`${SEALED_VALUE_PREFIX}${key}`);
      return;
    }
    const { iv, ciphertext } = await encryptRecord(getKey(), SEALED_MODULE, key, 1, value);
    storage.setItem(`${SEALED_VALUE_PREFIX}${key}`, JSON.stringify({ iv, ciphertext }));
  };

  for (const key of keys) {
    const sealed = storage.getItem(`${SEALED_VALUE_PREFIX}${key}`);
    if (sealed !== null) {
      const { iv, ciphertext } = JSON.parse(sealed) as { iv: string; ciphertext: string };
      const value = await decryptRecord(getKey(), { module: SEALED_MODULE, itemId: key, version: 1, iv, ciphertext, deleted: false });
      if (typeof value === 'string') values.set(key, value);
      storage.removeItem(key);
      continue;
    }
    const plain = storage.getItem(key);
    if (plain !== null) {
      await seal(key, plain);
      values.set(key, plain);
      storage.removeItem(key);
    }
  }

  let pending: Promise<void> = Promise.resolve();
  let failure: unknown;
  const written = new Set<string>();
  /** ADR 0031 § 3: wat versleuteld is opgeslagen, wordt teruggelezen, ontsleuteld en vergeleken. */
  const verify = async (key: string) => {
    const expected = values.get(key) ?? null;
    const sealed = storage.getItem(`${SEALED_VALUE_PREFIX}${key}`);
    if (expected === null) {
      if (sealed !== null) throw new Error(`${key} is niet verwijderd.`);
      return;
    }
    if (sealed === null) throw new Error(`${key} is niet opgeslagen.`);
    const { iv, ciphertext } = JSON.parse(sealed) as { iv: string; ciphertext: string };
    const actual = await decryptRecord(getKey(), { module: SEALED_MODULE, itemId: key, version: 1, iv, ciphertext, deleted: false });
    if (actual !== expected) throw new Error(`${key} wijkt af na teruglezen.`);
  };
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => {
      if (!keys.has(key)) throw new Error(`Onbekende PE-waarde: ${key}.`);
      if (value === null) values.delete(key);
      else values.set(key, value);
      written.add(key);
      pending = pending.then(() => seal(key, value)).catch((cause: unknown) => { failure = cause; });
    },
    async flush() {
      await pending;
      if (failure) {
        const cause = failure;
        failure = undefined;
        throw cause instanceof Error ? cause : new Error('Een instelling kon niet versleuteld worden opgeslagen.');
      }
      for (const key of [...written]) {
        await verify(key);
        written.delete(key);
      }
    }
  };
}


/** Local ownership marker; not a substitute for cryptographic unlock or server authorization. */
export const VAULT_OWNER_KEY = 'personal-ecosystem.vault.owner';

export function loadVaultOwner(storage: Pick<Storage, 'getItem'> = globalThis.localStorage): string | null {
  return storage.getItem(VAULT_OWNER_KEY);
}

/** Call only after verified account access and successful vault unlock. */
export function bindVaultOwner(userId: string, storage: Pick<Storage, 'getItem' | 'setItem'> = globalThis.localStorage): void {
  if (!userId.trim()) throw new Error('De accountidentiteit ontbreekt.');
  const owner = loadVaultOwner(storage);
  if (owner !== null && owner !== userId) throw new Error('Deze lokale kluis hoort bij een ander account.');
  storage.setItem(VAULT_OWNER_KEY, userId);
  if (loadVaultOwner(storage) !== userId) throw new Error('De kluiseigenaar kon niet worden opgeslagen.');
}
