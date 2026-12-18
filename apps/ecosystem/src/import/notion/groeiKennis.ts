import type { RowMatchConfidence } from '@ecosystem/core';
import { canonicalJson, sha256Hex } from '../../backup';
import { parseCheckbox, parseDate, parseDecimal, parseInteger, parseList, parsePercent, parseRelation, parseUrl, Unreadable, type RelationCell } from './convert';
import { parseNotionDatabase, type ParsedDatabase, type ParsedRow } from './database';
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
    case 'date':
      return parseDate(cell);
    case 'integer':
      return parseInteger(cell, field.min!, field.max!);
    case 'decimal':
      return parseDecimal(cell, field.min!, field.max!);
    case 'lookup': {
      const id = profile.values[field.key]?.[cell.trim()];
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

function notionOrigin(value: unknown): ExistingImport['origin'] | null {
  if (!value || typeof value !== 'object') return null;
  const origin = value as Record<string, unknown>;
  const key = origin.key as Record<string, unknown> | undefined;
  if (origin.source !== 'notion' || !key || typeof key.value !== 'string' || typeof origin.databaseId !== 'string' ||
      typeof origin.sourceHash !== 'string' || typeof origin.importedHash !== 'string') return null;
  return origin as unknown as ExistingImport['origin'];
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
  const existing: (ExistingImport & { target: TargetId })[] = [];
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
        existing.filter((record) => record.target === target.id),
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
        const decision = decisions.rows[rowIndex]!;
        work.rows.push({
          row, values, relations, errors,
          id: decision.recordId ?? `nieuw-${databaseIndex}-${rowIndex}`,
          status: decision.status, reason: decision.reason
        });
      });
    } catch (cause) {
      work.error = cause instanceof Error ? cause.message : 'Deze database kon niet worden gelezen.';
    }
  }

  // Round two: page ID → record, only for rows with a real Notion page ID (§ 5).
  const pages = new Map<string, { target: TargetId; id: string; unconfirmed: boolean }>();
  for (const record of existing) {
    if (record.origin.key.kind === 'notion_page_id') pages.set(record.origin.key.value, { target: record.target, id: record.recordId, unconfirmed: false });
  }
  for (const work of working) {
    for (const item of work.rows) {
      if (item.row.origin.key.kind !== 'notion_page_id' || item.errors.length || item.status === 'fout' || item.status === 'uitgesloten' || item.status === 'eerder_verwijderd') continue;
      pages.set(item.row.origin.key.value, { target: work.target.id, id: item.id, unconfirmed: UNCONFIRMED.has(item.row.origin.rowMatch.confidence) });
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
          const page = pages.get(pageId);
          if (!sourceHasPage || !page || page.target !== field.target) {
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
          record = { id: item.id, ...((work.target.id === 'studyPrograms' || work.target.id === 'transactions' || work.target.id === 'investmentPlans') ? { createdAt: importedAt, updatedAt: importedAt } : {}), ...work.target.finish(item.values, lookups) };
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
      if (writes && item.errors.length) {
        rows.push({ row: item.row, record: null, status: 'overgeslagen', reason: item.errors.join(' ') });
      } else {
        rows.push({ row: item.row, record: writes ? record : null, status: item.status, reason: item.reason });
      }
    }
    results.push({
      databaseId: work.input.database.databaseId, target: work.target, parsed: work.parsed, rows,
      relations: [...counts.values()], error: work.error
    });
  }
  // A proposed record may refer to another proposed record that failed validation.
  // Propagate blocked dependencies until no further records need to be skipped.
  const available = new Set(Object.values(stores).flatMap(records => (records ?? []).map(record => record.id)));
  const proposed = results.flatMap(result => result.rows.map(row => ({ row, target: result.target })));
  for (const { row } of proposed) {
    if (row.record && typeof row.record.id === 'string') available.add(row.record.id);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const { row, target } of proposed) {
      if (!row.record) continue;
      const missing = target.fields.filter(field => {
        if (field.kind !== 'relation' && field.kind !== 'relations') return false;
        const value = row.record![field.key];
        const ids = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
        return ids.some(id => typeof id === 'string' && !available.has(id));
      });
      if (!missing.length) continue;
      const id = row.record.id;
      if (typeof id === 'string' && !Object.values(stores).some(records => records?.some(record => record.id === id))) available.delete(id);
      row.record = null;
      row.status = 'overgeslagen';
      row.reason = 'Gekoppeld record niet beschikbaar: ' + missing.map(field => field.label).join(', ');
      changed = true;
    }
  }
  return results;
}
