import {
  computeReplacementKey, fitCells, MATCH_RULES_VERSION, normalizeCell, normalizeColumnName, occurrenceNumbers,
  type ImportKey, type ImportOrigin, type RowMatch
} from '@ecosystem/core';
import { sha256Hex } from '../../backup';

/** One text file from a Notion export, with its path inside the export. */
export interface NotionFile {
  path: string;
  content: string;
}

/** One Notion database: its `_all.csv` and the page files in its folder (ADR 0025 § 1). */
export interface DatabaseInput {
  csv: NotionFile;
  pages: readonly NotionFile[];
  databaseId: string;
  databaseName: string;
  exportedAt: string;
}

export type Provenance = Omit<ImportOrigin, 'importedAt' | 'importedHash'>;

export interface NotionPage {
  file: NotionFile;
  id: string;
  title: string;
  properties: Map<string, string>;
}

export interface ParsedRow {
  cells: string[];
  /** First line of the title cell, whitespace-normalized (§ 3f rules 1, 5). */
  title: string;
  /** The page linked to this row, or null when no unambiguous page exists. */
  page: NotionPage | null;
  origin: Provenance;
}

export interface ParsedDatabase {
  columns: string[];
  normalizedColumns: string[];
  titleIndex: number;
  rows: ParsedRow[];
  pages: NotionPage[];
  unrecognizedPaths: string[];
}

export interface PageCoverage {
  withoutRow: { id: string; path: string }[];
  ambiguous: { id: string; path: string }[];
  unrecognizedPaths: string[];
}

/** RFC 4180-style comma-separated data, including quoted line breaks and escaped quotes. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/u, '').replace(/\r\n?/gu, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else cell += c;
    } else if (c === '"' && !cell && !closed) {
      quoted = true;
    } else if (c === ',' || c === '\n') {
      row.push(cell); cell = ''; closed = false;
      if (c === '\n') { rows.push(row); row = []; }
    } else if (c === '"' || closed) {
      throw new Error('Ongeldige CSV-aanhaling.');
    } else {
      cell += c;
    }
  }
  if (quoted) throw new Error('Niet-afgesloten CSV-aanhaling.');
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  return rows;
}

export function firstLine(value: string): string {
  return value.split('\n')[0]!.replace(/\s+/gu, ' ').trim();
}

function equalAttachments(left: string, right: string): boolean {
  const pattern = /(!?\[[^\]]*\])\(([^)]+)\)/gu;
  const leftLinks = [...left.matchAll(pattern)];
  const rightLinks = [...right.matchAll(pattern)];
  if (!leftLinks.length || leftLinks.length !== rightLinks.length ||
      [...leftLinks, ...rightLinks].some((match) => /^(?:[a-z][a-z0-9+.-]*:|\/|#)/iu.test(match[2]!))) return false;
  const normalize = (value: string) => {
    let index = 0;
    return value.replace(pattern, (_match, label: string, path: string) => {
      const leftPath = leftLinks[index]![2]!;
      const rightPath = rightLinks[index]![2]!;
      index++;
      const relative = /^(?:\.\.\/)+/u.test(leftPath) || /^(?:\.\.\/)+/u.test(rightPath);
      return `${label}(${relative ? path.split('/').pop() : path})`;
    });
  };
  return normalize(left) === normalize(right);
}

/** The page ID comes literally from the file name (ADR 0025 § 3a); never computed. */
export function readPage(file: NotionFile): NotionPage | null {
  const id = file.path.match(/(?:^|\/)[^/]*?([0-9a-f]{32})\.md$/iu)?.[1]?.toLowerCase();
  if (!id) return null;
  const lines = normalizeCell(file.content).split('\n');
  const titleIndex = lines.findIndex((line) => /^# /u.test(line));
  const title = titleIndex < 0 ? '' : lines[titleIndex]!.slice(2).trim();
  const properties = new Map<string, string>();
  for (const line of lines.slice(titleIndex + 1)) {
    if (/^#{1,6}\s/u.test(line)) break;
    const match = line.match(/^([^:]+):\s*(.*)$/u);
    if (match) properties.set(normalizeColumnName(match[1]!), match[2]!);
  }
  return { file, id, title, properties };
}

function comparePage(page: NotionPage, columns: string[], cells: string[], titleIndex: number): { contradicts: boolean; compared: number } {
  let compared = 0;
  let contradicts = false;
  columns.forEach((column, index) => {
    if (index === titleIndex) return;
    const csvValue = firstLine(cells[index] ?? '');
    const pageValue = firstLine(page.properties.get(normalizeColumnName(column)) ?? '');
    if (csvValue) compared++;
    if (csvValue !== pageValue && !equalAttachments(csvValue, pageValue)) contradicts = true;
  });
  return { contradicts, compared };
}

interface PageCandidate {
  page: NotionPage;
  compared: number;
}

interface RowCandidates {
  title: string;
  candidates: NotionPage[];
  comparable: PageCandidate[];
}

interface PageMatch {
  candidate: PageCandidate;
  method: 'unique_title' | 'properties' | 'elimination';
}

function matchPages(rows: RowCandidates[]): (PageMatch | undefined)[] {
  const matches: (PageMatch | undefined)[] = rows.map(() => undefined);
  const selected = rows.map((row) => {
    if (row.comparable.length !== 1) return undefined;
    if (row.title && row.candidates.length === 1) return { candidate: row.comparable[0]!, method: 'unique_title' as const };
    if ((!row.title || row.candidates.length > 1) && row.comparable[0]!.compared > 0) {
      return { candidate: row.comparable[0]!, method: 'properties' as const };
    }
    return undefined;
  });
  const used = new Set<string>();
  selected.forEach((selection, index) => {
    if (!selection || selected.filter((other) => other?.candidate.page.id === selection.candidate.page.id).length !== 1) return;
    matches[index] = selection;
    used.add(selection.candidate.page.id);
  });

  rows.forEach((row, index) => {
    if (matches[index] || row.comparable.length < 2) return;
    const group = rows.map((other, otherIndex) => ({ other, otherIndex })).filter(({ other }) => other.title === row.title);
    if (group.length < 2 || group.filter(({ otherIndex }) => !matches[otherIndex]).length !== 1) return;
    const remaining = row.comparable.filter((candidate) => !used.has(candidate.page.id));
    if (remaining.length !== 1) return;
    const candidate = remaining[0]!;
    if (rows.some((other, otherIndex) => otherIndex !== index && !matches[otherIndex] &&
      other.comparable.some((option) => option.page.id === candidate.page.id))) return;
    matches[index] = { candidate, method: 'elimination' };
    used.add(candidate.page.id);
  });
  return matches;
}

function titleMatches(title: string, page: NotionPage): boolean {
  return title ? firstLine(page.title) === title : !page.title || page.title === 'Untitled';
}

/**
 * Parse one database in memory: rows, keys, row matches (§ 3a, § 3b, § 3f) and source rows (§ 3c).
 * `titleColumn: 'name'` requires a column Name or Naam; `'name-or-first'` falls back to the first column,
 * which is where Notion puts the title property in a CSV export.
 */
export async function parseNotionDatabase(
  input: DatabaseInput,
  options: { mapper: string; titleColumn: 'name' | 'name-or-first' }
): Promise<ParsedDatabase> {
  if (!/^[0-9a-f]{32}$/u.test(input.databaseId) || !Number.isFinite(Date.parse(input.exportedAt))) {
    throw new Error('Ongeldige database-ID of exportdatum.');
  }
  const csvRows = parseCsv(input.csv.content);
  const columns = csvRows.shift();
  if (!columns?.length) throw new Error('CSV-kolomkoppen ontbreken.');
  const normalizedColumns = columns.map(normalizeColumnName);
  if (new Set(normalizedColumns).size !== columns.length) throw new Error('Dubbele CSV-kolomnamen.');
  let titleIndex = normalizedColumns.findIndex((column) => column === 'Name' || column === 'Naam');
  if (titleIndex < 0) {
    if (options.titleColumn === 'name') throw new Error('CSV mist kolom Name of Naam.');
    titleIndex = 0;
  }
  const rows = csvRows.map((row) => fitCells(row, columns.length));
  const occurrences = occurrenceNumbers(rows);
  const pages: NotionPage[] = [];
  const unrecognizedPaths: string[] = [];
  for (const file of input.pages) {
    const page = readPage(file);
    if (page) pages.push(page);
    else unrecognizedPaths.push(file.path);
  }
  const ids = pages.map((page) => page.id);
  if (new Set(ids).size !== ids.length) throw new Error('Dubbele pagina-ID in export.');
  const rowCandidates = rows.map((cells): RowCandidates => {
    const title = firstLine(cells[titleIndex] ?? '');
    const candidates = pages.filter((page) => titleMatches(title, page));
    const comparable = candidates.map((page) => ({ page, ...comparePage(page, columns, cells, titleIndex) })).filter((candidate) => !candidate.contradicts);
    return { title, candidates, comparable };
  });
  const matches = matchPages(rowCandidates);
  const parsed = await Promise.all(rows.map(async (cells, index): Promise<ParsedRow> => {
    const candidateSet = rowCandidates[index]!;
    const match = matches[index];
    const rowMatch: RowMatch = match
      ? { method: match.method, confidence: match.method === 'unique_title' ? 'bevestigd' : match.method === 'properties' ? 'aannemelijk' : 'onzeker', candidates: candidateSet.candidates.length, comparedColumns: match.candidate.compared, matchRules: MATCH_RULES_VERSION }
      : { method: 'none', confidence: 'niet_van_toepassing', candidates: candidateSet.candidates.length, comparedColumns: 0, matchRules: MATCH_RULES_VERSION };
    const key: ImportKey = match
      ? { kind: 'notion_page_id', value: match.candidate.page.id }
      : await computeReplacementKey({ databaseId: input.databaseId, columns, cells, occurrence: occurrences[index]! });
    return {
      cells,
      title: candidateSet.title,
      page: match?.candidate.page ?? null,
      origin: {
        source: 'notion', key, rowMatch,
        sourceRow: { file: input.csv.path, rowNumber: index + 1, columns: [...columns], cells },
        databaseId: input.databaseId, databaseName: input.databaseName, exportedAt: input.exportedAt,
        mapper: options.mapper,
        sourceHash: await sha256Hex(JSON.stringify([normalizedColumns, cells]))
      }
    };
  }));
  return { columns, normalizedColumns, titleIndex, rows: parsed, pages, unrecognizedPaths };
}

/** Pages without a confirmed row, split into "no row" (§ 3e) and "ambiguous", without guessing. */
export function pageCoverage(database: ParsedDatabase): PageCoverage {
  const linked = new Set(database.rows.filter((row) => row.origin.key.kind === 'notion_page_id' &&
    (row.origin.rowMatch.confidence === 'bevestigd' || row.origin.rowMatch.confidence === 'handmatig_bevestigd'))
    .map((row) => row.origin.key.value));
  const result: PageCoverage = { withoutRow: [], ambiguous: [], unrecognizedPaths: [...database.unrecognizedPaths] };
  for (const page of database.pages) {
    if (linked.has(page.id)) continue;
    const target = database.rows.some((row) => titleMatches(row.title, page)) ? result.ambiguous : result.withoutRow;
    target.push({ id: page.id, path: page.file.path });
  }
  return result;
}
