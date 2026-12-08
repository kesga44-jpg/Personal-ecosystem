/**
 * Prototype sync-motor (ADR 0021 § 4, poort P-1). Niet aangesloten op de app en zonder netwerk.
 *
 * - Local-first: de modules blijven op IndexedDB werken; de motor vergelijkt lokale records met de laatst
 *   gesynchroniseerde stand, versleutelt wijzigingen en stuurt ze naar de server.
 * - De server ziet per record alleen module, willekeurige record-ID, versie en het versleutelde blok.
 *   De lokale record-ID (die soms een datum of naam bevat) zit ín het versleutelde blok.
 * - Schrijven met versiecontrole: de server accepteert versie n+1 alleen als hij nu versie n heeft.
 * - Conflicten worden nooit stil opgelost: beide versies blijven bewaard tot de gebruiker kiest.
 */
import { canonicalJson, withSyncLock } from '@ecosystem/storage';
import { decryptRecord, encryptRecord, randomItemId, type EncryptedItem } from './crypto';

export { canonicalJson } from '@ecosystem/storage';
/* ---------- Servercontract (zoals de geplande RPC op `pe.items`) ---------- */

export interface ServerItem extends EncryptedItem {
  /** Oplopend volgnummer van de server, voor ophalen "sinds". */
  seq: number;
}

export type PutResult = { ok: true; seq: number } | { ok: false; current: ServerItem };

export interface SyncServer {
  pull(since: number): Promise<{ items: ServerItem[]; cursor: number }>;
  /** Schrijft `item` als de server nu `expectedVersion` heeft (0 = nieuw); anders conflict met de huidige versie. */
  put(item: EncryptedItem, expectedVersion: number): Promise<PutResult>;
}

/** Transport adapters should use this only for temporary network or server-availability failures. */
export class RetryableSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RetryableSyncError';
  }
}

/** Server in het geheugen met dezelfde regels als de geplande `security definer`-RPC. Alleen voor het prototype en tests. */
export class MemoryServer implements SyncServer {
  private items = new Map<string, ServerItem>();
  private seq = 0;

  async pull(since: number) {
    const items = [...this.items.values()].filter((item) => item.seq > since).sort((a, b) => a.seq - b.seq);
    return { items: items.map((item) => ({ ...item })), cursor: this.seq };
  }

  async put(item: EncryptedItem, expectedVersion: number): Promise<PutResult> {
    const key = `${item.module}|${item.itemId}`;
    const current = this.items.get(key);
    const currentVersion = current?.version ?? 0;
    if (currentVersion !== expectedVersion || item.version !== expectedVersion + 1) {
      if (!current) throw new Error('Ongeldige versie voor een nieuw record.');
      return { ok: false, current: { ...current } };
    }
    this.seq += 1;
    this.items.set(key, { ...item, seq: this.seq });
    return { ok: true, seq: this.seq };
  }

  /** Wat een beheerder in de database zou zien. */
  dump(): ServerItem[] {
    return [...this.items.values()].map((item) => ({ ...item }));
  }
}

/* ---------- Lokale kant ---------- */

/** Een lokaal record van een module. `value === null` betekent verwijderd. */
export interface LocalRecord {
  module: string;
  id: string;
  value: unknown;
}

/** Hoe de motor bij de lokale moduledatabases komt (in de app: per module een IndexedDB). */
export interface LocalAdapter {
  list(): Promise<LocalRecord[]>;
  /** Schrijft een ontvangen record, of verwijdert het bij `value === null`. */
  apply(record: LocalRecord): Promise<void>;
  /**
   * Vergelijkt de actuele JSON-waarde met expectedValue volgens canonicalJson en schrijft alleen bij
   * gelijkheid. null betekent ontbrekend/verwijderd. Vergelijking en schrijven zijn atomisch ten
   * opzichte van alle lokale schrijvers, ook in andere tabbladen. Bij ongelijkheid geen wijziging.
   */
  applyIfUnchanged(record: LocalRecord, expectedValue: unknown): Promise<boolean>;
}

interface Entry {
  module: string;
  id: string;
  itemId: string;
  /** Laatst gesynchroniseerde versie op de server. */
  version: number;
  /** Hash van de laatst gesynchroniseerde inhoud; afwijking = lokaal gewijzigd. */
  hash: string;
}

export interface Conflict {
  module: string;
  id: string;
  local: unknown;
  server: unknown;
  serverVersion: number;
}

export interface SyncState {
  cursor: number;
  entries: Record<string, Entry>;
  conflicts: Conflict[];
}

export const emptySyncState = (): SyncState => ({ cursor: 0, entries: {}, conflicts: [] });

const key = (module: string, id: string) => `${module}|${id}`;

async function contentHash(value: unknown): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

interface Payload {
  id: string;
  value: unknown;
}

function isPayload(value: unknown): value is Payload {
  return !!value && typeof value === 'object' && typeof (value as Payload).id === 'string' && 'value' in (value as Payload);
}

function validateDeletionFlag(item: ServerItem, payload: Payload): void {
  if (typeof item.deleted !== 'boolean' || item.deleted !== (payload.value === null)) {
    throw new Error(`Record ${item.module}/${item.itemId} heeft een afwijkende verwijderstatus.`);
  }
}

export interface SyncResult {
  state: SyncState;
  pushed: number;
  pulled: number;
  newConflicts: number;
}

const SYNC_RETRY_DELAYS_MS = [250, 500] as const;

/**
 * Eén syncronde: eerst ophalen (en conflicten vaststellen), dan lokale wijzigingen versleuteld versturen.
 * Geeft een nieuwe toestand terug; de oude wordt niet gewijzigd.
 */
export async function syncOnce(options: { dek: CryptoKey; server: SyncServer; local: LocalAdapter; state: SyncState }): Promise<SyncResult> {
  const { dek, server, local } = options;
  const state: SyncState = JSON.parse(JSON.stringify(options.state)) as SyncState;
  const conflictsByKey = new Map(state.conflicts.map((item) => [key(item.module, item.id), item]));
  const conflicted = new Set(state.conflicts.map((item) => key(item.module, item.id)));
  let pushed = 0;
  let pulled = 0;
  let newConflicts = 0;

  const localRecords = new Map((await local.list()).map((record) => [key(record.module, record.id), record]));
  for (const conflict of state.conflicts) {
    conflict.local = localRecords.get(key(conflict.module, conflict.id))?.value ?? null;
  }
  const localHash = async (k: string) => (localRecords.has(k) ? contentHash(localRecords.get(k)!.value) : contentHash(null));
  const byItemId = new Map(Object.values(state.entries).map((entry) => [`${entry.module}|${entry.itemId}`, entry]));

  /* --- Ophalen --- */
  const { items, cursor } = await server.pull(state.cursor);
  for (const item of items) {
    const known = byItemId.get(`${item.module}|${item.itemId}`);
    if (known && known.version >= item.version) continue; // eigen eerdere schrijfactie
    const payload = await decryptRecord(dek, item);
    if (!isPayload(payload)) throw new Error(`Record ${item.module}/${item.itemId} heeft een onbekende inhoud.`);
    if (known && payload.id !== known.id) throw new Error(`Record ${item.module}/${item.itemId} heeft een afwijkende lokale ID.`);
    validateDeletionFlag(item, payload);
    const k = key(item.module, payload.id);
    const serverValue = item.deleted ? null : payload.value;
    const serverHash = await contentHash(serverValue);
    const entry = state.entries[k];
    const currentHash = await localHash(k);
    const locallyChanged = entry ? currentHash !== entry.hash : localRecords.has(k);
    const pendingConflict = conflictsByKey.get(k);
    if (pendingConflict) {
      if (!entry || entry.itemId !== item.itemId) throw new Error('Conflict hoort bij een ander serverrecord.');
      if (item.version < pendingConflict.serverVersion) throw new Error('Conflict bevat een oudere serverversie.');
      pendingConflict.local = localRecords.get(k)?.value ?? null;
      pendingConflict.server = serverValue;
      pendingConflict.serverVersion = item.version;
      continue;
    }
    if (locallyChanged && currentHash !== serverHash) {
      if (!conflicted.has(k)) {
        const conflict = { module: item.module, id: payload.id, local: localRecords.get(k)?.value ?? null, server: serverValue, serverVersion: item.version };
        state.conflicts.push(conflict);
        conflictsByKey.set(k, conflict);
        conflicted.add(k);
        newConflicts += 1;
      }
      state.entries[k] = { module: item.module, id: payload.id, itemId: item.itemId, version: entry?.version ?? 0, hash: entry?.hash ?? (await contentHash(null)) };
      continue;
    }
    if (!locallyChanged) {
      const expectedValue = localRecords.get(k)?.value ?? null;
      if (!await local.applyIfUnchanged({ module: item.module, id: payload.id, value: serverValue }, expectedValue)) {
        throw new Error('Lokale gegevens zijn tijdens synchronisatie gewijzigd; probeer opnieuw.');
      }
      if (serverValue === null) localRecords.delete(k);
      else localRecords.set(k, { module: item.module, id: payload.id, value: serverValue });
      pulled += 1;
    }
    state.entries[k] = { module: item.module, id: payload.id, itemId: item.itemId, version: item.version, hash: serverHash };
    byItemId.set(`${item.module}|${item.itemId}`, state.entries[k]!);
  }
  state.cursor = cursor;

  /* --- Versturen --- */
  const keys = new Set([...localRecords.keys(), ...Object.keys(state.entries)]);
  for (const k of keys) {
    if (conflicted.has(k)) continue;
    const record = localRecords.get(k);
    const entry = state.entries[k];
    const value = record ? record.value : null;
    const hash = await contentHash(value);
    if (entry && entry.hash === hash) continue;
    if (!entry && !record) continue;
    const module = record?.module ?? entry!.module;
    const id = record?.id ?? entry!.id;
    const itemId = entry?.itemId ?? randomItemId();
    const version = (entry?.version ?? 0) + 1;
    const encrypted = await encryptRecord(dek, module, itemId, version, { id, value } satisfies Payload, value === null);
    const result = await server.put(encrypted, entry?.version ?? 0);
    if (result.ok) {
      state.entries[k] = { module, id, itemId, version, hash };
      pushed += 1;
      continue;
    }
    // Iemand anders schreef tussendoor: niets overschrijven, conflict bewaren.
    if (result.current.module !== module || result.current.itemId !== itemId) {
      throw new Error('Conflictantwoord hoort bij een ander serverrecord.');
    }
    const payload = await decryptRecord(dek, result.current);
    if (!isPayload(payload)) throw new Error(`Record ${result.current.module}/${result.current.itemId} heeft een onbekende inhoud.`);
    if (payload.id !== id) throw new Error(`Record ${result.current.module}/${result.current.itemId} heeft een afwijkende lokale ID.`);
    validateDeletionFlag(result.current, payload);
    const serverValue = result.current.deleted ? null : payload.value;
    if ((await contentHash(serverValue)) === hash) {
      state.entries[k] = { module, id, itemId, version: result.current.version, hash };
      continue;
    }
    state.conflicts.push({ module, id, local: value, server: serverValue, serverVersion: result.current.version });
    conflicted.add(k);
    newConflicts += 1;
  }

  return { state, pushed, pulled, newConflicts };
}

/**
 * Herhaalt alleen een mislukte pull vóór er lokale of serverwrites zijn gedaan. Een put-fout kan
 * betekenen dat de server de write al heeft uitgevoerd en vereist expliciete reconciliatie.
 */
export async function syncWithRetry(
  options: { dek: CryptoKey; server: SyncServer; local: LocalAdapter; state: SyncState },
  wait: (milliseconds: number) => Promise<void> = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
): Promise<SyncResult> {
  const { server } = options;
  const retryingServer: SyncServer = {
    async pull(since) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await server.pull(since);
        } catch (cause) {
          if (!(cause instanceof RetryableSyncError) || attempt >= SYNC_RETRY_DELAYS_MS.length) throw cause;
          await wait(SYNC_RETRY_DELAYS_MS[attempt]!);
        }
      }
    },
    put: (item, expectedVersion) => server.put(item, expectedVersion)
  };
  return syncOnce({ ...options, server: retryingServer });
}

/**
 * Na een onderbroken ronde is de oude basis niet meer voldoende om lokale wijzigingen te herkennen
 * (ook niet wanneer een record terugverandert naar zijn oude waarde). Lees daarom de hele serverstand
 * en maak voor iedere afwijking een expliciet conflict, zonder lokaal of op de server te schrijven.
 */
export async function reconcileInterruptedSync(options: {
  dek: CryptoKey;
  server: SyncServer;
  local: LocalAdapter;
  state: SyncState;
}): Promise<SyncState> {
  const { dek, server, local } = options;
  const localRecords = new Map<string, LocalRecord>();
  for (const record of await local.list()) {
    const k = key(record.module, record.id);
    if (localRecords.has(k)) throw new Error('Lokale syncgegevens bevatten dubbele record-ID’s.');
    localRecords.set(k, record);
  }
  const oldByItem = new Map<string, Entry>();
  for (const entry of Object.values(options.state.entries)) {
    const itemKey = `${entry.module}|${entry.itemId}`;
    if (oldByItem.has(itemKey)) throw new Error('Syncboekhouding bevat dubbele server-ID’s.');
    oldByItem.set(itemKey, entry);
  }
  const oldConflicts = new Set(options.state.conflicts.map((item) => key(item.module, item.id)));
  const { items, cursor } = await server.pull(0);
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Error('Ongeldig servervolgnummer tijdens herstel.');
  const latest = new Map<string, ServerItem>();
  for (const item of items) {
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(item.module) || !/^[A-Za-z0-9_-]{22}$/.test(item.itemId) ||
        !Number.isSafeInteger(item.seq) || item.seq <= 0 || item.seq > cursor ||
        !Number.isSafeInteger(item.version) || item.version <= 0) {
      throw new Error('Ongeldig serverrecord tijdens herstel.');
    }
    const itemKey = `${item.module}|${item.itemId}`;
    const previous = latest.get(itemKey);
    if (previous && (item.seq <= previous.seq || item.version <= previous.version)) {
      throw new Error('Ongeldige servervolgorde tijdens herstel.');
    }
    latest.set(itemKey, item);
  }
  for (const itemKey of oldByItem.keys()) {
    if (!latest.has(itemKey)) throw new Error('Een bekend serverrecord ontbreekt; automatisch herstel is geblokkeerd.');
  }

  const state = emptySyncState();
  state.cursor = cursor;
  for (const [itemKey, item] of latest) {
    const payload = await decryptRecord(dek, item);
    if (!isPayload(payload) || !payload.id) throw new Error('Serverrecord heeft een ongeldige inhoud tijdens herstel.');
    validateDeletionFlag(item, payload);
    const k = key(item.module, payload.id);
    const known = options.state.entries[k];
    const old = oldByItem.get(itemKey);
    if ((known && known.itemId !== item.itemId) || (old && (old.id !== payload.id || old.version > item.version)) || state.entries[k]) {
      throw new Error('Een serverrecord hoort niet bij de bekende syncidentiteit.');
    }
    const serverValue = payload.value;
    const serverHash = await contentHash(serverValue);
    const localValue = localRecords.get(k)?.value ?? null;
    state.entries[k] = { module: item.module, id: payload.id, itemId: item.itemId, version: item.version, hash: serverHash };
    if (oldConflicts.has(k) || await contentHash(localValue) !== serverHash) {
      state.conflicts.push({ module: item.module, id: payload.id, local: localValue, server: serverValue, serverVersion: item.version });
    }
  }
  return state;
}

/**
 * Prototype zonder duurzame boekhouding. De app mag dit niet gebruiken als bewijs dat een
 * onderbroken ronde is hersteld of als basis voor afmelden.
 */
export function syncExclusive(
  options: { dek: CryptoKey; server: SyncServer; local: LocalAdapter; state: SyncState },
  wait?: (milliseconds: number) => Promise<void>
): Promise<SyncResult> {
  return withSyncLock(() => syncWithRetry(options, wait));
}

/**
 * Lost een conflict op na een keuze van de gebruiker.
 * - `server`: de serverversie wordt lokaal geschreven.
 * - `local`: de lokale versie blijft en gaat bij de volgende syncronde als nieuwe versie naar de server.
 */
export async function resolveConflict(options: { state: SyncState; local: LocalAdapter; module: string; id: string; choice: 'local' | 'server' }): Promise<SyncState> {
  if (options.choice !== 'local' && options.choice !== 'server') throw new Error('Ongeldige conflictkeuze.');
  const state: SyncState = JSON.parse(JSON.stringify(options.state)) as SyncState;
  const index = state.conflicts.findIndex((item) => item.module === options.module && item.id === options.id);
  if (index < 0) throw new Error('Conflict niet gevonden.');
  const conflict = state.conflicts[index]!;
  const k = key(conflict.module, conflict.id);
  const entry = state.entries[k];
  if (!entry) throw new Error('Geen syncgegevens voor dit record.');
  const chosenValue = options.choice === 'server' ? conflict.server : conflict.local;
  if (!await options.local.applyIfUnchanged({ module: conflict.module, id: conflict.id, value: chosenValue }, conflict.local)) {
    throw new Error('Lokale gegevens zijn na het tonen van het conflict gewijzigd; synchroniseer opnieuw.');
  }
  // Basis wordt de serverversie; een afwijkende lokale inhoud gaat in de volgende ronde naar de server.
  state.entries[k] = { ...entry, version: conflict.serverVersion, hash: await contentHash(conflict.server) };
  state.conflicts.splice(index, 1);
  return state;
}
