import {
  canonicalJson,
  openEncryptedLocalDatabase,
  withSyncLock,
  type KeyProvider
} from '@ecosystem/storage';
import { decryptRecord, encryptRecord, randomItemId } from './crypto';
import { emptySyncState, reconcileInterruptedSync, resolveConflict, syncWithRetry, type LocalAdapter, type SyncResult, type SyncServer, type SyncState } from './sync';
import { SYNC_JOURNAL_CONFIG } from './syncJournalConfig';

const codec = { encryptRecord, decryptRecord, randomItemId };
const journalId = 'state';

interface JournalRecord {
  id: typeof journalId;
  format: 1;
  userId: string;
  inProgress: boolean;
  state: SyncState;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validState(value: unknown): value is SyncState {
  if (!object(value) || !Number.isSafeInteger(value.cursor) || (value.cursor as number) < 0 ||
      !object(value.entries) || !Array.isArray(value.conflicts)) return false;
  for (const [key, entry] of Object.entries(value.entries)) {
    if (!object(entry) || typeof entry.module !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(entry.module) ||
        typeof entry.id !== 'string' || !entry.id || key !== `${entry.module}|${entry.id}` ||
        typeof entry.itemId !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(entry.itemId) ||
        !Number.isSafeInteger(entry.version) || (entry.version as number) < 0 ||
        typeof entry.hash !== 'string' || !/^[a-f0-9]{64}$/.test(entry.hash)) return false;
  }
  const seen = new Set<string>();
  for (const conflict of value.conflicts) {
    if (!object(conflict) || typeof conflict.module !== 'string' || typeof conflict.id !== 'string' ||
        !('local' in conflict) || !('server' in conflict) ||
        typeof conflict.serverVersion !== 'number' || !Number.isSafeInteger(conflict.serverVersion) || conflict.serverVersion < 1) return false;
    const key = `${conflict.module}|${conflict.id}`;
    const entry = value.entries[key];
    if (seen.has(key) || !Object.hasOwn(value.entries, key) || !object(entry) ||
        entry.module !== conflict.module || entry.id !== conflict.id) return false;
    seen.add(key);
  }
  return true;
}

function validateRecord(value: unknown, userId: string): JournalRecord {
  if (!object(value) || value.id !== journalId || value.format !== 1 || typeof value.userId !== 'string' ||
      typeof value.inProgress !== 'boolean' || !validState(value.state)) {
    throw new Error('De versleutelde syncboekhouding ontbreekt of is ongeldig; synchronisatie is geblokkeerd.');
  }
  if (value.userId !== userId) throw new Error('De syncboekhouding hoort bij een ander account.');
  return { id: journalId, format: 1, userId, inProgress: value.inProgress, state: value.state };
}

/**
 * Nog niet aangesloten op de app. De caller moet userId online aan de exacte PE-sessie binden,
 * de kluis bij sessieverlies sluiten en initialisatie alleen expliciet bij een nieuwe lokale start toestaan.
 */
export async function openSyncJournal(userId: string, keyProvider: KeyProvider): Promise<{
  initialize(): Promise<void>;
  read(): Promise<{ state: SyncState; inProgress: boolean }>;
  run(options: { local: LocalAdapter; server: SyncServer }): Promise<SyncResult>;
  recover(options: { local: LocalAdapter; server: SyncServer }): Promise<SyncState>;
  resolve(options: { local: LocalAdapter; module: string; id: string; choice: 'local' | 'server' }): Promise<SyncState>;
  close(): void;
}> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('Een geldig PE-account is vereist voor syncboekhouding.');
  }
  const database = await openEncryptedLocalDatabase(SYNC_JOURNAL_CONFIG, { keyProvider, codec, durableWrites: true });

  async function load(): Promise<JournalRecord> {
    return validateRecord(await database.get('journal', journalId), userId);
  }

  async function save(record: JournalRecord): Promise<void> {
    await database.put('journal', record);
    if (canonicalJson(await load()) !== canonicalJson(record)) {
      throw new Error('De syncboekhouding kon niet bevestigd worden teruggelezen.');
    }
  }

  return {
    async initialize() {
      await withSyncLock(async () => {
        const record: JournalRecord = { id: journalId, format: 1, userId, inProgress: false, state: emptySyncState() };
        if (!await database.putIfAbsent('journal', record)) throw new Error('Syncboekhouding bestaat al; initialisatie is geweigerd.');
        if (canonicalJson(await load()) !== canonicalJson(record)) throw new Error('De nieuwe syncboekhouding kon niet bevestigd worden.');
      });
    },
    async read() {
      const { state, inProgress } = await load();
      return { state, inProgress };
    },
    async run(options) {
      return withSyncLock(async () => {
        const record = await load();
        if (record.inProgress) throw new Error('Een eerdere syncronde is onderbroken; herstel is vereist voordat sync verder kan.');
        await save({ ...record, inProgress: true });
        const result = await syncWithRetry({ ...options, dek: keyProvider.getKey(), state: record.state });
        await save({ ...record, state: result.state, inProgress: false });
        return result;
      });
    },
    async resolve(options) {
      return withSyncLock(async () => {
        const record = await load();
        if (record.inProgress) throw new Error('Een eerdere syncronde is onderbroken; herstel is vereist voordat sync verder kan.');
        await save({ ...record, inProgress: true });
        const state = await resolveConflict({ ...options, state: record.state });
        await save({ ...record, state, inProgress: false });
        return state;
      });
    },
    async recover(options) {
      return withSyncLock(async () => {
        const record = await load();
        if (!record.inProgress) throw new Error('Er is geen onderbroken syncactie om te herstellen.');
        const state = await reconcileInterruptedSync({ ...options, dek: keyProvider.getKey(), state: record.state });
        await save({ ...record, state, inProgress: false });
        return state;
      });
    },
    close() { database.close(); }
  };
}
