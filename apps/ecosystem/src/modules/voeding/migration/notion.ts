import { isNotionPageId, isReplacementKeyValue, normalizeCell, originProblems, type ImportOrigin } from '@ecosystem/core';
import { pageCoverage, parseNotionDatabase, type NotionFile, type PageCoverage } from '../../../import/notion/database';

export { parseCsv, type NotionFile } from '../../../import/notion/database';

export interface SourceIngredient {
  name: string;
  amount: number | null;
  unit: string | null;
  original: string;
}

export interface SourceMeasure {
  name: string;
  value: string;
}

export interface SourceAttachment {
  name: string;
  path: string;
}

export type RecipeProvenance = Omit<ImportOrigin, 'importedAt' | 'importedHash'>;

export interface ImportedRecipe {
  name: string;
  ingredients: SourceIngredient[];
  servings: number | null;
  steps: string[];
  nutrition: SourceMeasure[];
  micronutrients: SourceMeasure[];
  categories: string[];
  tags: string[];
  attachments: SourceAttachment[];
  origin: RecipeProvenance;
  sourceMarkdown: string | null;
  warnings: string[];
}

export interface RecipeExport {
  csv: NotionFile;
  pages: readonly NotionFile[];
  databaseId: string;
  databaseName: string;
  exportedAt: string;
}

export type RecipePageCoverage = PageCoverage;

/** CSV columns the recipe mapper reads; other filled columns are kept only as source text. */
export const RECIPE_COLUMNS = ['Name', 'Naam', 'Porties', 'Categorie', 'Tags'] as const;

export function validateImportedRecipe(input: unknown): asserts input is ImportedRecipe {
  if (!input || typeof input !== 'object') throw new Error('Ongeldig tussenformaat voor recept.');
  const value = input as ImportedRecipe;
  if (typeof value.name !== 'string' || !Array.isArray(value.ingredients) ||
      !value.ingredients.every((item) => !!item && typeof item === 'object' && typeof item.name === 'string' && typeof item.original === 'string' &&
        (item.amount === null || (Number.isFinite(item.amount) && item.amount > 0)) &&
        (item.unit === null || typeof item.unit === 'string')) ||
      !(value.servings === null || (Number.isInteger(value.servings) && value.servings > 0)) ||
      ![value.steps, value.categories, value.tags, value.warnings].every((items) => Array.isArray(items) && items.every((item) => typeof item === 'string')) ||
      ![value.nutrition, value.micronutrients].every((items) => Array.isArray(items) && items.every((item) => !!item && typeof item === 'object' && typeof item.name === 'string' && typeof item.value === 'string')) ||
      !Array.isArray(value.attachments) || !value.attachments.every((item) => !!item && typeof item === 'object' && typeof item.name === 'string' && typeof item.path === 'string') ||
      !(value.sourceMarkdown === null || typeof value.sourceMarkdown === 'string') ||
      !value.origin || typeof value.origin !== 'object' || value.origin.source !== 'notion' ||
      typeof value.origin.sourceHash !== 'string' || !/^[0-9a-f]{64}$/u.test(value.origin.sourceHash) ||
      typeof value.origin.databaseId !== 'string' || !isNotionPageId(value.origin.databaseId) ||
      typeof value.origin.databaseName !== 'string' || typeof value.origin.mapper !== 'string' ||
      typeof value.origin.exportedAt !== 'string' || !Number.isFinite(Date.parse(value.origin.exportedAt)) ||
      !value.origin.key || typeof value.origin.key !== 'object' ||
      !(value.origin.key.kind === 'notion_page_id' && typeof value.origin.key.value === 'string' && isNotionPageId(value.origin.key.value) ||
        value.origin.key.kind === 'replacement_key' && typeof value.origin.key.value === 'string' && isReplacementKeyValue(value.origin.key.value)) ||
      !value.origin.rowMatch || typeof value.origin.rowMatch !== 'object' ||
      !value.origin.sourceRow || typeof value.origin.sourceRow !== 'object' ||
      typeof value.origin.sourceRow.file !== 'string' || !Number.isInteger(value.origin.sourceRow.rowNumber) || value.origin.sourceRow.rowNumber < 1 ||
      !Array.isArray(value.origin.sourceRow.columns) || !value.origin.sourceRow.columns.every((column) => typeof column === 'string') ||
      !Array.isArray(value.origin.sourceRow.cells) || !value.origin.sourceRow.cells.every((cell) => typeof cell === 'string')) {
    throw new Error('Ongeldig tussenformaat voor recept.');
  }
  if (originProblems({ ...value.origin, importedAt: '', importedHash: '' }).length) {
    throw new Error('Ongeldige herkomst in tussenformaat voor recept.');
  }
  const { key, rowMatch } = value.origin;
  if (!['unique_title', 'properties', 'elimination', 'manual_verification', 'none'].includes(rowMatch.method) ||
      !Number.isInteger(rowMatch.candidates) || rowMatch.candidates < 0 ||
      !Number.isInteger(rowMatch.comparedColumns) || rowMatch.comparedColumns < 0 ||
      (key.kind === 'replacement_key' && (key.version !== 'rk1' || key.normalization !== 'notion-csv-1' ||
        key.databaseId !== value.origin.databaseId || !Array.isArray(key.columns) || !key.columns.every((item) => typeof item === 'string') ||
        !Array.isArray(key.cells) || !key.cells.every((item) => typeof item === 'string') ||
        key.columns.length !== key.cells.length || !Number.isInteger(key.occurrence) || key.occurrence < 1))) {
    throw new Error('Ongeldige herkomst in tussenformaat voor recept.');
  }
}

function sectionLines(markdown: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let section = '';
  for (const line of normalizeCell(markdown).split('\n')) {
    const heading = line.match(/^#{2,6}\s+(.+?)\s*$/u);
    if (heading) {
      section = heading[1]!.toLocaleLowerCase('nl-NL');
      if (!sections.has(section)) sections.set(section, []);
    } else if (section) sections.get(section)!.push(line);
  }
  return sections;
}

function itemLines(lines: string[] = []): string[] {
  return lines.map((line) => line.replace(/^\s*(?:[-*]\s+|\d+[.)]\s+)/u, '').trim()).filter(Boolean);
}

function ingredient(original: string): SourceIngredient {
  const text = original.replace(/^\s*(?:[-*]\s+|\d+[.)]\s+)/u, '').trim();
  const match = text.match(/^(\d+(?:[.,]\d+)?)\s+(g|ml|stuk|stuks|portie|porties)\s+(.+)$/iu);
  if (!match) return { name: text, amount: null, unit: null, original };
  const amount = Number(match[1]!.replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) return { name: match[3]!.trim(), amount: null, unit: match[2]!.toLocaleLowerCase('nl-NL'), original };
  return { name: match[3]!.trim(), amount, unit: match[2]!.toLocaleLowerCase('nl-NL'), original };
}

function measures(lines: string[] = []): SourceMeasure[] {
  return itemLines(lines).map((line) => {
    const index = line.indexOf(':');
    return index < 0 ? { name: line, value: '' } : { name: line.slice(0, index).trim(), value: line.slice(index + 1).trim() };
  });
}

function attachments(markdown: string): SourceAttachment[] {
  const result: SourceAttachment[] = [];
  for (const match of markdown.matchAll(/!?\[([^\]]*)\]\(([^)]+)\)/gu)) {
    const path = match[2]!.trim();
    if (!/^(?:[a-z][a-z0-9+.-]*:|#|\/)/iu.test(path)) result.push({ name: path.split('/').pop() || path, path });
  }
  return result;
}

function hasUnrecognizedPreamble(markdown: string): boolean {
  const lines = normalizeCell(markdown).split('\n');
  const titleIndex = lines.findIndex((line) => /^# /u.test(line));
  if (titleIndex < 0) return true;
  for (const line of lines.slice(titleIndex + 1)) {
    if (/^#{1,6}\s/u.test(line)) break;
    if (line.trim() && !/^[^:]+:\s*.*$/u.test(line)) return true;
  }
  return lines.slice(0, titleIndex).some((line) => line.trim());
}

/** Parse a declared recipe export in memory. No page is used unless the CSV row matches it. */
export async function parseRecipeExport(input: RecipeExport, ingredientColumns: readonly string[] = []): Promise<ImportedRecipe[]> {
  const database = await parseNotionDatabase(input, { mapper: 'notion-voeding-recipes@1', titleColumn: 'name' });
  const { normalizedColumns, titleIndex } = database;
  return database.rows.map((row) => {
    const { cells, origin } = row;
    const name = cells[titleIndex]!.trim();
    const matched = row.page;
    const markdown = matched?.file.content ?? null;
    const sections = sectionLines(markdown ?? '');
    const ingredients = (sections.get('ingrediënten') ?? []).filter((line) => line.trim()).map(ingredient);
    const column = (label: string) => cells[normalizedColumns.indexOf(label)]?.trim() ?? '';
    const servingsText = column('Porties');
    const servingsValue = /^\d+$/u.test(servingsText) ? Number(servingsText) : 0;
    const servings = Number.isSafeInteger(servingsValue) && servingsValue > 0 ? servingsValue : null;
    const warnings: string[] = [];
    if (!matched) warnings.push('Geen eenduidige paginakoppeling; paginainhoud ontbreekt.');
    if (matched && origin.rowMatch.method !== 'unique_title') warnings.push('Paginakoppeling vereist controle.');
    if (servingsText && servings === null) warnings.push('Aantal porties is onleesbaar.');
    if (ingredients.some((line) => line.amount === null)) warnings.push('Een hoeveelheid of eenheid is onbekend; brontekst is bewaard.');
    const knownSections = new Set(['ingrediënten', 'bereiding', 'voedingswaarden', 'micronutriënten']);
    if ([...sections.keys()].some((section) => !knownSections.has(section))) warnings.push('Niet-herkende Markdown-secties zijn alleen als brontekst bewaard.');
    const knownColumns = new Set<string>([...RECIPE_COLUMNS, ...ingredientColumns]);
    if (normalizedColumns.some((column, i) => !knownColumns.has(column) && cells[i]?.trim())) {
      warnings.push('Niet-herkende CSV-kolommen zijn alleen als brontekst bewaard.');
    }
    if (matched && [...matched.properties.keys()].some((column) => !normalizedColumns.includes(column))) {
      warnings.push('Niet-herkende pagina-eigenschappen zijn alleen als brontekst bewaard.');
    }
    if (markdown && (hasUnrecognizedPreamble(markdown) || /!?\[[^\]]*\]\((?:[a-z][a-z0-9+.-]*:|\/|#)/iu.test(markdown))) {
      warnings.push('Niet-herkende pagina-inhoud is alleen als brontekst bewaard.');
    }
    const result: ImportedRecipe = {
      name, ingredients, servings, steps: itemLines(sections.get('bereiding')),
      nutrition: measures(sections.get('voedingswaarden')), micronutrients: measures(sections.get('micronutriënten')),
      categories: column('Categorie').split(',').map((item) => item.trim()).filter(Boolean),
      tags: column('Tags').split(',').map((item) => item.trim()).filter(Boolean),
      attachments: attachments(markdown ?? ''), sourceMarkdown: markdown, warnings, origin
    };
    validateImportedRecipe(result);
    return result;
  });
}

/** Classify supplied recipe pages without claiming that an ambiguous title has no CSV row. */
export async function inspectRecipePageCoverage(input: RecipeExport): Promise<RecipePageCoverage> {
  return pageCoverage(await parseNotionDatabase(input, { mapper: 'notion-voeding-recipes@1', titleColumn: 'name' }));
}
