import type { SessionExercise } from '../../modules/kracht/domain';
import type { ImportOrigin, RowMatchConfidence } from '@ecosystem/core';
import { canonicalJson, sha256Hex } from '../../backup';
import { parseCheckbox, parseDate, parseDecimal, parseInteger, parseList, parsePercent, parseRelation, parseTimestamp, parseUrl, Unreadable, type RelationCell } from './convert';
import { parseNotionDatabase, type ParsedDatabase, type ParsedRow } from './database';
import { assembleStrengthWorkouts } from './strengthWorkouts';
import { classifyRows, type DryRunOptions, type ExistingImport, type RowStatus } from './dryRun';
import type { ScannedDatabase } from './exportScan';
import type { DatabaseProfile } from './profile';
import { targetById, type FieldDefinition, type Lookups, type TargetDefinition, type TargetId } from './targets';

/** A record that is already in the Groei database (any origin). */
export interface StoredRecord {
  id: string;
  origin?: unknown;
  [field: string]: unknown;
}

/** Existing records per import target, from all module databases. */
export type TargetStores = Partial<Record<TargetId, readonly StoredRecord[]>>;
/** @deprecated Use TargetStores. */
export type GroeiStores = TargetStores;

export interface ProfileInput {
  database: ScannedDatabase;
  profile: DatabaseProfile;
}

export interface MappedRow {
  row: ParsedRow;
  /** The record as it would be written, or null when the row is skipped. */
  record: Record<string, unknown> | null;
  status: RowStatus;
  reason: string;
  strengthExercises?: readonly SessionExercise[];
  strengthSetOrigins?: ParsedRow['origin'][];
}

/** Relation counts per field (ADR 0025 § 5, § 5a). */
export interface RelationCount {
  field: string;
  label: string;
  /** Resolved to a record from the export (or an earlier import). */
  fromExport: number;
  /** In the export but not resolvable: no page ID on one side, or the target is not in this import. */
  missing: number;
  /** Written, but source or target has a row match that still needs the owner's confirmation. */
  viaUnconfirmedMatch: number;
}

export interface ProfileDatabaseResult {
  databaseId: string;
  target: TargetDefinition;
  parsed: ParsedDatabase | null;
  rows: MappedRow[];
  relations: RelationCount[];
  error: string | null;
}

const UNCONFIRMED: ReadonlySet<RowMatchConfidence> = new Set(['aannemelijk', 'onzeker']);

function comparable(record: Record<string, unknown>): Record<string, unknown> {
  const { id: _id, createdAt: _created, updatedAt: _updated, origin: _origin, ...fields } = record;
  return fields;
}

export async function recordHash(record: Record<string, unknown>): Promise<string> {
  return sha256Hex(canonicalJson(comparable(record)));
}

function convert(field: FieldDefinition, cell: string, profile: DatabaseProfile, lookups: Lookups): unknown {
  switch (field.kind) {
    case 'title':
    case 'text':
      return cell.trim();
    case 'timestamp':
      return parseTimestamp(cell);
    case 'lines':
      return cell.split(/\r\n|\r|\n/u).map(line => line.trim()).filter(Boolean);
    case 'date':
      return parseDate(cell);
    case 'integer':
      return parseInteger(cell, field.min!, field.max!);
    case 'decimal':
      return parseDecimal(cell, field.min!, field.max!);
    case 'lookup': {
      const value = cell.trim();
      const id = profile.values[field.key]?.[value];
      if (!field.required && !value && id === undefined) return null;
      if (id === undefined) throw new Unreadable('waarde niet gekoppeld');
      if (!lookups[field.lookup!].some((option) => option.id === id)) throw new Unreadable('gekoppeld record bestaat niet meer;');
      return id;
    }
    case 'percent':
      return parsePercent(cell);
    case 'checkbox':
      return parseCheckbox(cell);
    case 'list':
      return parseList(cell);
    case 'url':
      return parseUrl(cell);
    case 'enum': {
      const value = profile.values[field.key]?.[cell.trim()];
      if (value === undefined) throw new Unreadable('waarde niet gekoppeld');
      return value;
    }
    default:
      return undefined;
  }
}

function notionOrigin(value: unknown): ImportOrigin | null {
  if (!value || typeof value !== 'object') return null;
  const origin = value as Record<string, unknown>;
  const key = origin.key as Record<string, unknown> | undefined;
  if (origin.source !== 'notion' || !key || typeof key.value !== 'string' || typeof origin.databaseId !== 'string' ||
      typeof origin.sourceHash !== 'string' || typeof origin.importedHash !== 'string') return null;
  return origin as unknown as ImportOrigin;
}

function storageTarget(target: TargetId): TargetId {
  return target === 'strengthWorkouts' ? 'sessions' : target;
}

interface Working {
  input: ProfileInput;
  target: TargetDefinition;
  parsed: ParsedDatabase | null;
  error: string | null;
  rows: {
    row: ParsedRow;
    id: string;
    values: Record<string, unknown>;
    relations: Map<string, RelationCell>;
    errors: string[];
    status: RowStatus;
    reason: string;
  }[];
}

/**
 * Dry run for Groei and Kennis: map every row with the owner's profile, resolve relations in a second round
 * across all chosen databases and earlier imports, validate, and classify (ADR 0025 § 4, § 5). Writes nothing.
 */
export async function mapProfileDatabases(
  inputs: readonly ProfileInput[],
  exportedAt: string,
  stores: TargetStores,
  options: DryRunOptions,
  importedAt: string,
  lookups: Lookups = { exercises: [], habits: [] }
): Promise<ProfileDatabaseResult[]> {
  const existingChecks = new Set((stores.habitChecks ?? []).map((check) => check.id));
  const seenChecks = new Set<string>();
  const existing: (ExistingImport & { target: TargetId; origin: ImportOrigin })[] = [];
  for (const [target, records] of Object.entries(stores) as [TargetId, readonly StoredRecord[]][]) {
    for (const record of records) {
      const origin = notionOrigin(record.origin);
      if (origin) existing.push({ recordId: record.id, origin, currentHash: await recordHash(record), target });
    }
  }

  const working: Working[] = [];
  for (const [databaseIndex, input] of inputs.entries()) {
    const target = targetById(input.profile.target)!;
    const work: Working = { input, target, parsed: null, error: null, rows: [] };
    /**
     * Habit checks have no origin of their own: the check ID `${habitId}:${date}` is the key, so a second import
     * cannot create duplicates. Only ticked cells count; an unticked cell never removes a check.
     */
    const habitChecks = (row: ParsedRow, values: Record<string, unknown>, errors: string[]): { status: RowStatus; reason: string } => {
      const date = values.date;
      if (errors.length || typeof date !== 'string') return { status: 'overgeslagen', reason: errors.join(' ') || 'Datum ontbreekt.' };
      const checks: Record<string, string>[] = [];
      for (const [column, habitId] of Object.entries(input.profile.values.habits ?? {})) {
        const index = work.parsed!.normalizedColumns.indexOf(column);
        if (index < 0) return { status: 'overgeslagen', reason: 'Een gekoppelde vinkjeskolom staat niet in deze export.' };
        if (!lookups.habits.some((habit) => habit.id === habitId)) return { status: 'overgeslagen', reason: 'Een gekoppelde gewoonte bestaat niet meer.' };
        try {
          if (parseCheckbox(row.cells[index] ?? '')) checks.push({ id: `${habitId}:${date}`, habitId, date });
        } catch {
          return { status: 'overgeslagen', reason: 'Vinkje niet leesbaar.' };
        }
      }
      values.checks = checks;
      if (checks.some((check) => seenChecks.has(check.id!))) return { status: 'fout', reason: 'Dezelfde gewoonte en dag staan meer dan eens in de export.' };
      checks.forEach((check) => seenChecks.add(check.id!));
      if (!checks.length) return { status: 'overgeslagen', reason: 'Geen afvinkingen in deze rij.' };
      const fresh = checks.filter((check) => !existingChecks.has(check.id!)).length;
      return fresh
        ? { status: 'nieuw', reason: `${fresh} nieuwe afvinking(en), ${checks.length - fresh} al aanwezig.` }
        : { status: 'ongewijzigd', reason: 'Alle afvinkingen staan er al.' };
    };
    working.push(work);
    try {
      const missingRequired = target.fields.filter((field) => field.required && !input.profile.columns[field.key]);
      if (missingRequired.length) throw new Error(`Koppel eerst: ${missingRequired.map((field) => field.label).join(', ')}.`);
      const parsed = await parseNotionDatabase(
        { csv: input.database.csv, pages: input.database.pages, databaseId: input.database.databaseId, databaseName: input.database.databaseName, exportedAt },
        { mapper: target.mapper, titleColumn: 'name-or-first' }
      );
      work.parsed = parsed;
      const indexes = new Map<string, number>();
      for (const [field, column] of Object.entries(input.profile.columns)) {
        const index = parsed.normalizedColumns.indexOf(column);
        if (index < 0) throw new Error(`De gekoppelde kolom voor ${target.fields.find((candidate) => candidate.key === field)?.label ?? field} staat niet in deze export.`);
        indexes.set(field, index);
      }
      const decisions = classifyRows(
        parsed.rows.map((row) => ({ key: row.origin.key, databaseId: row.origin.databaseId, sourceHash: row.origin.sourceHash })),
        existing.filter((record) => record.target === storageTarget(target.id)),
        options
      );
      parsed.rows.forEach((row, rowIndex) => {
        const values: Record<string, unknown> = { ...target.defaults };
        const relations = new Map<string, RelationCell>();
        const errors: string[] = [];
        for (const field of target.fields) {
          const index = indexes.get(field.key);
          if (index === undefined) continue;
          const cell = row.cells[index] ?? '';
          if (field.kind === 'relation' || field.kind === 'relations') {
            relations.set(field.key, parseRelation(cell));
            continue;
          }
          try {
            values[field.key] = convert(field, cell, input.profile, lookups);
          } catch (cause) {
            errors.push(`${field.label}: ${cause instanceof Unreadable ? `${cause.message} niet leesbaar` : 'niet leesbaar'}.`);
          }
        }
        if (target.id === 'habits' && values.frequency === 'dagelijks') values.weeklyTarget = 7;
        if (target.id === 'habitChecks') {
          work.rows.push({ row, values, relations, errors, id: `nieuw-${databaseIndex}-${rowIndex}`, ...habitChecks(row, values, errors) });
          return;
        }
        if (UNCONFIRMED.has(row.origin.rowMatch.confidence)) errors.push('Rijkoppeling vereist goedkeuring in de inventaris.');
        let decision = decisions.rows[rowIndex]!;
        let id = decision.recordId ?? `nieuw-${databaseIndex}-${rowIndex}`;
        if (target.naturalDateId && typeof values.date === 'string') {
          if (decision.recordId && decision.recordId !== values.date) {
            decision = { status: 'conflict', reason: 'De datum van het bestaande record wijkt af.' };
          } else if (decision.status === 'nieuw' && stores[target.id]?.some(record => record.id === values.date)) {
            decision = { status: 'conflict', reason: 'Er staat al een registratie op deze datum.' };
          }
          id = values.date;
        }
        work.rows.push({
          row, values, relations, errors,
          id,
          status: decision.status, reason: decision.reason
        });
      });
    } catch (cause) {
      work.error = cause instanceof Error ? cause.message : 'Deze database kon niet worden gelezen.';
    }
  }

  // Scope identities to the relation's destination store and keep ambiguity visible.
  type Page = { id: string; unconfirmed: boolean };
  const pageKey = (target: TargetId, pageId: string) => `${target}:${pageId}`;
  const pages = new Map<string, Page | null>();
  function addPage(target: TargetId, pageId: string, page: Page) {
    const key = pageKey(target, pageId);
    pages.set(key, pages.has(key) ? null : page);
  }
  for (const record of existing) {
    const keys = [record.origin.key, ...(record.origin.previousKeys ?? [])];
    for (const key of new Set(keys.filter(key => key.kind === 'notion_page_id').map(key => key.value))) {
      addPage(record.target, key, {
        id: record.recordId,
        unconfirmed: UNCONFIRMED.has(record.origin.rowMatch?.confidence)
      });
    }
  }
  const occurrences = new Map<string, number>();
  const dateOccurrences = new Map<string, number>();
  for (const work of working) {
    for (const item of work.rows) {
      const key = pageKey(storageTarget(work.target.id), item.row.origin.key.value);
      occurrences.set(key, (occurrences.get(key) ?? 0) + 1);
      if (work.target.naturalDateId && typeof item.values.date === 'string') {
        const dateKey = pageKey(work.target.id, item.id);
        dateOccurrences.set(dateKey, (dateOccurrences.get(dateKey) ?? 0) + 1);
      }
    }
  }
  for (const work of working) {
    for (const item of work.rows) {
      const origin = item.row.origin;
      const key = pageKey(work.target.id, origin.key.value);
      if ((occurrences.get(pageKey(storageTarget(work.target.id), origin.key.value)) ?? 0) > 1) {
        item.status = 'fout';
        item.reason = 'Dezelfde sleutel staat meer dan eens in de export.';
      }
      if ((dateOccurrences.get(pageKey(work.target.id, item.id)) ?? 0) > 1 &&
          (item.status === 'nieuw' || item.status === 'bijgewerkt')) {
        item.status = 'conflict';
        item.reason = 'Meerdere bronrijen gebruiken deze datum.';
      }
      if (options.tombstoneKeys?.has(origin.key.value)) {
        pages.delete(key);
        continue;
      }
      if (origin.key.kind !== 'notion_page_id' || item.errors.length || item.status !== 'nieuw') continue;
      addPage(work.target.id, origin.key.value, { id: item.id, unconfirmed: false });
    }
  }

  const selectedWorkouts = working.filter(work => work.target.id === 'strengthWorkouts')
    .flatMap(work => work.rows).filter(row => row.status !== 'uitgesloten' && row.status !== 'eerder_verwijderd');
  const setOwners = new Map<string, number>();
  for (const workout of selectedWorkouts) {
    for (const id of workout.relations.get('setIds')?.pageIds ?? []) setOwners.set(id, (setOwners.get(id) ?? 0) + 1);
  }
  for (const workout of selectedWorkouts) {
    if (workout.relations.get('setIds')?.pageIds.some(id => (setOwners.get(id) ?? 0) > 1)) {
      workout.errors.push('Een set hoort bij meer dan één training.');
    }
  }

  const results: ProfileDatabaseResult[] = [];
  for (const work of working) {
    const counts = new Map<string, RelationCount>();
    for (const field of work.target.fields) {
      if ((field.kind === 'relation' || field.kind === 'relations') && work.input.profile.columns[field.key]) {
        counts.set(field.key, { field: field.key, label: field.label, fromExport: 0, missing: 0, viaUnconfirmedMatch: 0 });
      }
    }
    const rows: MappedRow[] = [];
    for (const item of work.rows) {
      const sourceHasPage = item.row.origin.key.kind === 'notion_page_id';
      for (const [key, cell] of item.relations) {
        const field = work.target.fields.find((candidate) => candidate.key === key)!;
        const count = counts.get(key)!;
        const ids: string[] = [];
        for (const pageId of cell.pageIds) {
          const page = pages.get(pageKey(field.target!, pageId));
          if (!sourceHasPage || !page) {
            count.missing++;
            item.errors.push(`${field.label}: gekoppeld record ontbreekt of heeft een ander type.`);
            continue;
          }
          ids.push(page.id);
          count.fromExport++;
          if (page.unconfirmed || UNCONFIRMED.has(item.row.origin.rowMatch.confidence)) {
            count.viaUnconfirmedMatch++;
            item.errors.push(`${field.label}: gekoppeld record vereist bevestiging.`);
          }
        }
        if (cell.unresolved) {
          count.missing++;
          item.errors.push(`${field.label}: bronverwijzing is niet eenduidig.`);
        }
        if (field.kind === 'relations') item.values[key] = [...new Set(ids)];
        else if (ids.length > 1) item.errors.push(`${field.label}: meer dan één verwijzing.`);
        else item.values[key] = ids[0] ?? null;
        if (key === 'parentId' && item.values[key] === item.id) {
          item.errors.push('Hoofddoel: een doel kan geen subdoel van zichzelf zijn.');
          item.values[key] = null;
        }
      }
      if (work.target.id === 'actions' && !item.errors.length) {
        const done = item.values.status === 'klaar';
        if (done && item.values.doneAt === null) item.errors.push('Afgeronde actie zonder datum van afronden.');
        if (!done && item.values.doneAt !== null) item.errors.push('Datum van afronden bij een actie die niet klaar is.');
      }
      if (work.target.id === 'habitChecks') {
        rows.push({ row: item.row, record: item.status === 'nieuw' ? { checks: item.values.checks } : null, status: item.status, reason: item.reason });
        continue;
      }
      let record: Record<string, unknown> = { id: item.id, ...item.values, createdAt: importedAt, updatedAt: importedAt };
      if (work.target.finish && !item.errors.length) {
        try {
          record = { id: item.id, ...((work.target.id === 'studyPrograms' || work.target.id === 'transactions' || work.target.id === 'investmentPlans') ? { createdAt: importedAt, updatedAt: importedAt } : {}), ...work.target.finish(item.values, lookups, importedAt) };
        } catch (cause) {
          item.errors.push(cause instanceof Error ? cause.message : 'Ongeldig record.');
        }
      }
      if (!item.errors.length) {
        try {
          work.target.validate(record);
        } catch (cause) {
          item.errors.push(cause instanceof Error ? cause.message : 'Ongeldig record.');
        }
      }
      const writes = item.status === 'nieuw' || item.status === 'bijgewerkt';
      const compareGrouped = work.target.id === 'strengthWorkouts' &&
        (item.status === 'ongewijzigd' || item.status === 'lokaal_gewijzigd');
      if ((writes || compareGrouped) && item.errors.length) {
        rows.push({ row: item.row, record: null, status: 'overgeslagen', reason: item.errors.join(' ') });
      } else {
        rows.push({ row: item.row, record: (writes || compareGrouped) ? record : null, status: item.status, reason: item.reason });
      }
    }
    results.push({
      databaseId: work.input.database.databaseId, target: work.target, parsed: work.parsed, rows,
      relations: [...counts.values()], error: work.error
    });
  }
  // A proposed record may refer to another proposed record that failed validation.
  // Propagate blocked dependencies until no further records need to be skipped.
  const persisted = new Set(Object.entries(stores).flatMap(([target, records]) =>
    records.map(record => pageKey(target as TargetId, record.id))));
  const available = new Set(persisted);
  const proposed = results.flatMap(result => result.rows.map(row => ({ row, target: result.target, result })));
  for (const { row, target } of proposed) {
    if (row.record && typeof row.record.id === 'string') available.add(pageKey(target.id, row.record.id));
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const { row, target, result } of proposed) {
      if (!row.record) continue;
      const missing = target.fields.filter(field => {
        if (field.kind !== 'relation' && field.kind !== 'relations') return false;
        const value = row.record![field.key];
        const ids = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
        return ids.some(id => typeof id === 'string' && !available.has(pageKey(field.target!, id)));
      });
      if (!missing.length) continue;
      const id = row.record.id;
      if (typeof id === 'string' && !persisted.has(pageKey(target.id, id))) {
        available.delete(pageKey(target.id, id));
      }
      for (const field of missing) {
        const count = result.relations.find(relation => relation.field === field.key)!;
        const value = row.record[field.key];
        const ids = Array.isArray(value) ? value : [value];
        const lost = ids.filter(id => typeof id === 'string' && !available.has(pageKey(field.target!, id))).length;
        count.fromExport -= lost;
        count.missing += lost;
      }
      row.record = null;
      row.status = 'overgeslagen';
      row.reason = 'Gekoppeld record niet beschikbaar: ' + missing.map(field => field.label).join(', ');
      changed = true;
    }
  }
  await assembleStrengthWorkouts(results, stores, lookups, existing, recordHash);
  return results;
}
