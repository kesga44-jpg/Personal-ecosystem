import type { ImportKey, ImportOrigin } from '@ecosystem/core';

/** Row outcome of a dry run, ADR 0025 § 4. */
export type RowStatus =
  | 'nieuw'
  | 'bijgewerkt'
  | 'ongewijzigd'
  | 'lokaal_gewijzigd'
  | 'conflict'
  | 'eerder_verwijderd'
  | 'uitgesloten'
  | 'nieuwe_kandidaat'
  | 'overgeslagen'
  | 'samengevoegd'
  | 'fout';

export const ROW_STATUS_LABELS: Readonly<Record<RowStatus, string>> = {
  nieuw: 'Nieuw',
  bijgewerkt: 'Bijgewerkt',
  ongewijzigd: 'Ongewijzigd',
  lokaal_gewijzigd: 'Lokaal gewijzigd, behouden',
  conflict: 'Conflict',
  eerder_verwijderd: 'Eerder verwijderd',
  uitgesloten: 'Uitgesloten',
  nieuwe_kandidaat: 'Nieuwe kandidaat, ter beoordeling',
  overgeslagen: 'Overgeslagen',
  samengevoegd: 'Opgenomen in een training',
  fout: 'Fout'
};

export interface SourceRowInput {
  key: ImportKey;
  databaseId: string;
  sourceHash: string;
}

/** A record that an earlier import wrote, with the hash of its fields as they are now. */
export interface ExistingImport {
  recordId: string;
  origin: Pick<ImportOrigin, 'key' | 'databaseId' | 'sourceHash' | 'importedHash' | 'previousKeys'>;
  currentHash: string;
}

export interface RowDecision {
  status: RowStatus;
  reason: string;
  recordId?: string;
}

export interface DryRunOptions {
  excludedKeys?: ReadonlySet<string>;
  tombstoneKeys?: ReadonlySet<string>;
}

export interface DryRunResult {
  rows: RowDecision[];
  /** Earlier imported records of these databases whose key is not in this export. Nothing is removed. */
  notInExport: string[];
}

function keysOf(record: ExistingImport): string[] {
  return [record.origin.key.value, ...(record.origin.previousKeys ?? []).map((key) => key.value)];
}

/**
 * Classify every source row against earlier imports, in memory (ADR 0025 § 2, § 4).
 * Writes nothing, never merges or deduplicates, and never deletes.
 */
export function classifyRows(
  rows: readonly SourceRowInput[],
  existing: readonly ExistingImport[],
  options: DryRunOptions = {}
): DryRunResult {
  const sourceCounts = new Map<string, number>();
  for (const row of rows) sourceCounts.set(row.key.value, (sourceCounts.get(row.key.value) ?? 0) + 1);
  const owners = new Map<string, ExistingImport[]>();
  for (const record of existing) {
    for (const key of keysOf(record)) owners.set(key, [...(owners.get(key) ?? []), record]);
  }
  const importedDatabases = new Set(existing.map((record) => record.origin.databaseId));

  const decisions = rows.map((row): RowDecision => {
    const key = row.key.value;
    const found = owners.get(key) ?? [];
    if ((sourceCounts.get(key) ?? 0) > 1) return { status: 'fout', reason: 'Dezelfde sleutel staat meer dan eens in de export.' };
    if (found.length > 1) return { status: 'fout', reason: 'Meer dan één bestaand record heeft deze sleutel.' };
    if (options.excludedKeys?.has(key)) return { status: 'uitgesloten', reason: 'Op de uitsluitlijst.' };
    if (options.tombstoneKeys?.has(key)) return { status: 'eerder_verwijderd', reason: 'Door de eigenaar verwijderd na een eerdere import.' };
    const record = found[0];
    if (!record) {
      if (row.key.kind === 'replacement_key' && importedDatabases.has(row.databaseId)) {
        return { status: 'nieuwe_kandidaat', reason: 'Nieuwe vervangende sleutel in een eerder geïmporteerde database; de eigenaar kiest.' };
      }
      return { status: 'nieuw', reason: 'Nog niet geïmporteerd.' };
    }
    const sourceChanged = record.origin.sourceHash !== row.sourceHash;
    const locallyChanged = record.currentHash !== record.origin.importedHash;
    if (!sourceChanged) {
      return locallyChanged
        ? { status: 'lokaal_gewijzigd', reason: 'Bron gelijk; handmatige wijziging blijft staan.', recordId: record.recordId }
        : { status: 'ongewijzigd', reason: 'Bron en record zijn gelijk.', recordId: record.recordId };
    }
    return locallyChanged
      ? { status: 'conflict', reason: 'Bron en record zijn allebei gewijzigd; de eigenaar kiest.', recordId: record.recordId }
      : { status: 'bijgewerkt', reason: 'Bron gewijzigd; record niet handmatig gewijzigd.', recordId: record.recordId };
  });

  const present = new Set(rows.map((row) => row.key.value));
  const databases = new Set(rows.map((row) => row.databaseId));
  const notInExport = existing
    .filter((record) => databases.has(record.origin.databaseId) && !keysOf(record).some((key) => present.has(key)))
    .map((record) => record.recordId);
  return { rows: decisions, notInExport };
}

export function countStatuses(decisions: readonly { status: RowStatus }[]): Record<RowStatus, number> {
  const counts = Object.fromEntries(Object.keys(ROW_STATUS_LABELS).map((status) => [status, 0])) as Record<RowStatus, number>;
  for (const decision of decisions) counts[decision.status]++;
  return counts;
}
