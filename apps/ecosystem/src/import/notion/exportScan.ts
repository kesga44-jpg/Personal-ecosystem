import type { NotionFile } from './database';

/** One file from the chosen export folder. Only CSV and Markdown are read; attachments are only counted. */
export interface ExportEntry {
  path: string;
  size: number;
  text(): Promise<string>;
}

export interface ScannedDatabase {
  databaseId: string;
  databaseName: string;
  csv: NotionFile;
  /** True when the `_all.csv` variant is used (ADR 0025 § 1). */
  usesAllCsv: boolean;
  folder: string | null;
  pages: NotionFile[];
  attachments: number;
}

export interface MissingLink {
  from: string;
  target: string;
}

export interface ExportScan {
  databases: ScannedDatabase[];
  /** Markdown pages outside any database folder. */
  standalonePages: string[];
  /** Nested ZIPs (Part-1.zip, ...) must be unpacked first; the app adds no ZIP dependency (ADR 0025, alternatives). */
  nestedZips: string[];
  /** Links to a page or database that is not in the chosen folder ("ontbreekt in export", § 1). */
  missingLinks: MissingLink[];
  /** Files that were too large to read; they are not used. */
  tooLarge: string[];
  totalFiles: number;
}

/** CSV and Markdown files above this size are not read. Notion text exports stay far below it. */
export const MAX_TEXT_BYTES = 5 * 1024 * 1024;

const CSV_NAME = /^(.*?)\s([0-9a-f]{32})(_all)?\.csv$/iu;

function dirname(path: string): string {
  const index = path.lastIndexOf('/');
  return index < 0 ? '' : path.slice(0, index);
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function join(dir: string, name: string): string {
  return dir ? `${dir}/${name}` : name;
}

/** Resolve a relative link against a directory; null for links that leave the export. */
export function resolveLink(dir: string, target: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(target);
  } catch {
    decoded = target;
  }
  const parts = dir ? dir.split('/') : [];
  for (const part of decoded.split('/')) {
    if (part === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else if (part && part !== '.') {
      parts.push(part);
    }
  }
  return parts.join('/');
}

function linkTargets(text: string): string[] {
  const targets: string[] = [];
  // Markdown links and CSV relation cells such as "Titel (Map/Pagina%20abc.md)".
  for (const match of text.matchAll(/\]\(([^()\s]+)\)|\(([^()]+?\.(?:md|csv))\)/giu)) {
    const target = (match[1] ?? match[2])!.trim();
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/iu.test(target)) continue;
    if (/\.(?:md|csv)$/iu.test(target.split('#')[0]!)) targets.push(target.split('#')[0]!);
  }
  return targets;
}

/**
 * Recognize the databases in an unpacked Notion export, in memory and read-only.
 * A database is a CSV named `<name> <32 hex>.csv`; `_all.csv` wins over the plain CSV (§ 1).
 * Its pages are the Markdown files directly in the folder `<name>` or `<name> <id>` next to the CSV.
 */
export async function scanExport(entries: readonly ExportEntry[]): Promise<ExportScan> {
  const paths = new Set(entries.map((entry) => entry.path));
  const texts = new Map<string, string>();
  const tooLarge: string[] = [];
  for (const entry of entries) {
    if (!/\.(?:csv|md)$/iu.test(entry.path)) continue;
    if (entry.size > MAX_TEXT_BYTES) tooLarge.push(entry.path);
    else texts.set(entry.path, await entry.text());
  }

  const byId = new Map<string, { name: string; path: string; all: boolean }[]>();
  for (const path of texts.keys()) {
    const match = basename(path).match(CSV_NAME);
    if (!match) continue;
    const id = match[2]!.toLowerCase();
    byId.set(id, [...(byId.get(id) ?? []), { name: match[1]!.trim(), path, all: !!match[3] }]);
  }

  const databases: ScannedDatabase[] = [];
  const claimed = new Set<string>();
  for (const [databaseId, files] of [...byId].sort(([, a], [, b]) => a[0]!.path.localeCompare(b[0]!.path))) {
    const chosen = files.find((file) => file.all) ?? files[0]!;
    const dir = dirname(chosen.path);
    const folders = [join(dir, chosen.name), join(dir, `${chosen.name} ${databaseId}`)];
    const folder = folders.find((candidate) => entries.some((entry) => entry.path.startsWith(`${candidate}/`))) ?? null;
    const pages: NotionFile[] = [];
    let attachments = 0;
    if (folder) {
      for (const entry of entries) {
        if (!entry.path.startsWith(`${folder}/`)) continue;
        if (/\.md$/iu.test(entry.path) && dirname(entry.path) === folder) {
          const content = texts.get(entry.path);
          if (content !== undefined) pages.push({ path: entry.path, content });
          claimed.add(entry.path);
        } else if (!/\.(?:md|csv)$/iu.test(entry.path)) {
          attachments++;
        }
      }
    }
    databases.push({
      databaseId, databaseName: chosen.name, csv: { path: chosen.path, content: texts.get(chosen.path)! },
      usesAllCsv: chosen.all, folder, pages: pages.sort((a, b) => a.path.localeCompare(b.path)), attachments
    });
  }

  const missingLinks: MissingLink[] = [];
  for (const [path, text] of texts) {
    for (const target of linkTargets(text)) {
      const resolved = resolveLink(dirname(path), target);
      if (resolved === null || !paths.has(resolved)) missingLinks.push({ from: path, target });
    }
  }

  return {
    databases,
    standalonePages: [...texts.keys()].filter((path) => /\.md$/iu.test(path) && !claimed.has(path) &&
      !databases.some((database) => database.folder && path.startsWith(`${database.folder}/`))).sort(),
    nestedZips: entries.filter((entry) => /\.zip$/iu.test(entry.path)).map((entry) => entry.path).sort(),
    missingLinks,
    tooLarge: tooLarge.sort(),
    totalFiles: entries.length
  };
}

/** Folder selection gives `webkitRelativePath`; a plain multi-file selection only the file name. */
export function entriesFromFiles(files: Iterable<File>): ExportEntry[] {
  return [...files].map((file) => ({
    path: (file.webkitRelativePath || file.name).normalize('NFC'),
    size: file.size,
    text: () => file.text()
  }));
}
