/**
 * Conversion of Notion CSV cells to app values. Every function either returns a value or throws
 * `Unreadable`; nothing is guessed (ADR 0025 § 5, § 11 "Historie").
 */
export class Unreadable extends Error {}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  januari: 1, februari: 2, maart: 3, mei: 5, juni: 6, juli: 7, augustus: 8, oktober: 10,
  mrt: 3, okt: 10
};

function dateKey(year: number, month: number, day: number): string {
  const key = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const date = new Date(`${key}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) throw new Unreadable('datum');
  return key;
}

const TIME = String.raw`(?:\s+\d{1,2}:\d{2}(?:\s*[AP]M)?(?:\s+\(?[A-Z]{2,5}\)?)?)?`;

/** A single date as Notion exports it; a time is dropped, a range (→) is refused. Empty gives null. */
export function parseDate(cell: string): string | null {
  const value = cell.trim();
  if (!value) return null;
  if (value.includes('→')) throw new Unreadable('datumbereik');
  let match = value.match(new RegExp(String.raw`^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?${TIME}$`, 'iu'));
  if (match) return dateKey(Number(match[1]), Number(match[2]), Number(match[3]));
  match = value.match(new RegExp(String.raw`^([A-Za-z]+)\.?\s+(\d{1,2}),\s+(\d{4})${TIME}$`, 'iu'));
  if (match && MONTHS[match[1]!.toLowerCase()]) return dateKey(Number(match[3]), MONTHS[match[1]!.toLowerCase()]!, Number(match[2]));
  match = value.match(new RegExp(String.raw`^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})${TIME}$`, 'iu'));
  if (match && MONTHS[match[2]!.toLowerCase()]) return dateKey(Number(match[3]), MONTHS[match[2]!.toLowerCase()]!, Number(match[1]));
  throw new Unreadable('datum');
}

/** Require a source timestamp with an explicit UTC offset. */
export function parseTimestamp(cell: string): string | null {
  const value = cell.trim();
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u.test(value) ||
      !Number.isFinite(Date.parse(value))) throw new Unreadable('starttijd met tijdzone');
  parseDate(value);
  return value;
}

/** Whole number within bounds. Empty gives null. */
export function parseInteger(cell: string, min: number, max: number): number | null {
  const value = cell.trim();
  if (!value) return null;
  if (!/^-?\d+$/u.test(value)) throw new Unreadable('getal');
  const number = Number(value);
  if (number < min || number > max) throw new Unreadable('getal buiten bereik');
  return number;
}

/** Decimal number with a dot, within bounds. A comma is refused: `1,5` and `1,500` are ambiguous. Empty gives null. */
export function parseDecimal(cell: string, min: number, max: number): number | null {
  const value = cell.trim();
  if (!value) return null;
  if (!/^-?\d+(?:\.\d+)?$/u.test(value)) throw new Unreadable('getal');
  const number = Number(value);
  if (number < min || number > max) throw new Unreadable('getal buiten bereik');
  return number;
}

/** Whole percentage 0–100, written as `75%` or `75`. Fractions such as `0.75` are refused. */
export function parsePercent(cell: string): number | null {
  const value = cell.trim().replace(/\s*%$/u, '');
  return parseInteger(value, 0, 100);
}

/** Notion checkbox: Yes/No. Empty counts as No. */
export function parseCheckbox(cell: string): boolean {
  const value = cell.trim().toLowerCase();
  if (value === 'yes' || value === 'ja' || value === 'true') return true;
  if (value === '' || value === 'no' || value === 'nee' || value === 'false') return false;
  throw new Unreadable('vinkje');
}

/** Multi-select: comma-separated, trimmed, without empties or duplicates. */
export function parseList(cell: string): string[] {
  return [...new Set(cell.split(',').map((item) => item.trim()).filter(Boolean))];
}

export function parseUrl(cell: string): string {
  const value = cell.trim();
  if (value && !/^https?:\/\/\S+$/iu.test(value)) throw new Unreadable('link');
  return value;
}

export interface RelationCell {
  /** Page IDs that literally appear in the cell (file path or Notion link). */
  pageIds: string[];
  /** The cell names related pages that cannot be resolved to a page ID. */
  unresolved: boolean;
}

const PAGE_ID_AT_END = /(?:^|[^0-9a-f])([0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/iu;

function relationPageId(part: string): string | null {
  const reference = (part.match(/\(([^()]*)\)?$/u)?.[1] ?? part).trim();
  let path: string;
  if (/^https:\/\//iu.test(reference)) {
    let url: URL;
    try { url = new URL(reference); } catch { return null; }
    if (!/(?:^|\.)(?:notion\.so|notion\.site|notion\.com)$/iu.test(url.hostname)) return null;
    path = url.pathname.replace(/\/$/u, '');
  } else {
    const relative = reference.match(/^((?![a-z][a-z0-9+.-]*:|\/).+)\.md(?:#[^\s]*)?$/iu);
    if (!relative) return null;
    path = relative[1]!;
  }
  try { path = decodeURIComponent(path); } catch { return null; }
  return path.match(PAGE_ID_AT_END)?.[1]?.replaceAll('-', '').toLowerCase() ?? null;
}

/** Read the page ID from each exported Notion link or Markdown path. */
export function parseRelation(cell: string): RelationCell {
  const parts = cell.trim().split(/\)\s*,\s*/u).filter(part => part.trim());
  const ids = parts.map(relationPageId);
  return {
    pageIds: [...new Set(ids.filter(id => id !== null))],
    unresolved: ids.some(id => id === null)
  };
}
