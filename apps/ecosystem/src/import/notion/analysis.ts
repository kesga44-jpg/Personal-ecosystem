import type { RowMatchConfidence } from '@ecosystem/core';
import { pageCoverage, parseNotionDatabase, type PageCoverage } from './database';
import type { ScannedDatabase } from './exportScan';
import { countStatuses, type RowStatus } from './dryRun';
import { parseRecipeExport, RECIPE_COLUMNS } from '../../modules/voeding/migration/notion';
import { mapRecipe, previewRecipes, type PreviewItem } from '../../modules/voeding/migration/preview';
import type { Ingredient, Recipe, RecipeIngredient } from '../../modules/voeding/recipes';

export interface MapperDefinition {
  id: string;
  label: string;
  knownColumns: readonly string[];
  /** Suggest this mapper only when the columns clearly fit; the owner can always choose. */
  suggests(columns: readonly string[]): boolean;
}

/** Mappers available in this version. Groei and Kennis follow in A9, the other sources in A15. */
export const MAPPERS: readonly MapperDefinition[] = [
  {
    id: 'notion-voeding-recipes@1',
    label: 'Recepten → Voeding',
    knownColumns: RECIPE_COLUMNS,
    suggests: (columns) => (columns.includes('Name') || columns.includes('Naam')) && columns.includes('Porties')
  }
];

export function suggestMapper(columns: readonly string[]): string | null {
  return MAPPERS.find((mapper) => mapper.suggests(columns))?.id ?? null;
}

/** Local data the dry run compares against. Read only; nothing is written. */
export interface DryRunContext {
  recipes: readonly Recipe[];
  recipeLines: readonly RecipeIngredient[];
  products: readonly Ingredient[];
  excludedKeys: ReadonlySet<string>;
  tombstoneKeys: ReadonlySet<string>;
}

export interface ReviewRow {
  title: string;
  confidence: RowMatchConfidence;
  reason: string;
}

export interface StatusRow {
  title: string;
  status: RowStatus;
  reason: string;
}

export interface DatabaseAnalysis {
  databaseId: string;
  databaseName: string;
  csvPath: string;
  usesAllCsv: boolean;
  mapperId: string | null;
  rowCount: number;
  columns: string[];
  knownColumns: string[];
  unknownColumns: string[];
  keyKinds: { notion_page_id: number; replacement_key: number };
  confidences: Record<RowMatchConfidence, number>;
  /** Rows with an `aannemelijk` or `onzeker` match, shown first (§ 3b, § 6). */
  review: ReviewRow[];
  coverage: PageCoverage;
  attachments: number;
  statuses: Record<RowStatus, number>;
  rows: StatusRow[];
  error: string | null;
}

const REVIEW_REASONS: Partial<Record<RowMatchConfidence, string>> = {
  aannemelijk: 'Meerdere pagina’s met deze titel; gekoppeld op eigenschappen. Gebruikerscontrole vereist.',
  onzeker: 'Gekoppeld via uitsluiting. Gebruikerscontrole vereist.'
};

function recipeStatus(item: PreviewItem): { status: RowStatus; reason: string } {
  if (item.status === 'new') return { status: 'nieuw', reason: item.reason };
  if (item.status === 'unchanged') return { status: 'ongewijzigd', reason: item.reason };
  if (item.status === 'conflict') return { status: 'conflict', reason: item.reason };
  if (item.reason === 'Uitgesloten.') return { status: 'uitgesloten', reason: item.reason };
  if (item.reason === 'Eerder verwijderd.') return { status: 'eerder_verwijderd', reason: item.reason };
  if (item.reason.startsWith('Nieuwe vervangende sleutel')) return { status: 'nieuwe_kandidaat', reason: item.reason };
  const details = [...item.mapped.report.errors, ...item.mapped.report.missing.map((field) => `Ontbreekt: ${field}.`)];
  return { status: 'overgeslagen', reason: details.length ? `${item.reason} ${details.join(' ')}` : item.reason };
}

function emptyConfidences(): Record<RowMatchConfidence, number> {
  return { bevestigd: 0, aannemelijk: 0, onzeker: 0, handmatig_bevestigd: 0, niet_van_toepassing: 0 };
}

/** Dry run for one database: parse, match, map and classify in memory (ADR 0025 § 2). */
export async function analyzeDatabase(
  database: ScannedDatabase,
  exportedAt: string,
  mapperId: string | null,
  context: DryRunContext
): Promise<DatabaseAnalysis> {
  const input = { csv: database.csv, pages: database.pages, databaseId: database.databaseId, databaseName: database.databaseName, exportedAt };
  const mapper = MAPPERS.find((candidate) => candidate.id === mapperId) ?? null;
  const base: DatabaseAnalysis = {
    databaseId: database.databaseId, databaseName: database.databaseName, csvPath: database.csv.path,
    usesAllCsv: database.usesAllCsv, mapperId: mapper?.id ?? null, rowCount: 0, columns: [], knownColumns: [], unknownColumns: [],
    keyKinds: { notion_page_id: 0, replacement_key: 0 }, confidences: emptyConfidences(), review: [],
    coverage: { withoutRow: [], ambiguous: [], unrecognizedPaths: [] }, attachments: database.attachments,
    statuses: countStatuses([]), rows: [], error: null
  };
  try {
    const parsed = await parseNotionDatabase(input, { mapper: mapper?.id ?? 'geen', titleColumn: 'name-or-first' });
    base.rowCount = parsed.rows.length;
    base.columns = parsed.columns;
    const known = new Set(mapper?.knownColumns ?? []);
    base.knownColumns = parsed.normalizedColumns.filter((column) => known.has(column));
    base.unknownColumns = parsed.normalizedColumns.filter((column) => !known.has(column));
    for (const row of parsed.rows) {
      base.keyKinds[row.origin.key.kind]++;
      base.confidences[row.origin.rowMatch.confidence]++;
      const reason = REVIEW_REASONS[row.origin.rowMatch.confidence];
      if (reason) base.review.push({ title: row.title, confidence: row.origin.rowMatch.confidence, reason });
    }
    base.review.sort((a, b) => (a.confidence === b.confidence ? 0 : a.confidence === 'onzeker' ? -1 : 1));
    base.coverage = pageCoverage(parsed);

    if (!mapper) {
      base.rows = parsed.rows.map((row) => ({ title: row.title, status: 'overgeslagen', reason: 'Geen mapper gekozen; deze database wordt niet geïmporteerd.' }));
    } else {
      const sources = await parseRecipeExport(input);
      const mapped = await Promise.all(sources.map((source, index) => mapRecipe(
        source, context.products,
        { recipe: `droogloop-${index}`, lines: source.ingredients.map((_, line) => `droogloop-${index}-${line}`) },
        new Date().toISOString()
      )));
      const preview = previewRecipes(mapped, context.recipes, context.recipeLines, {
        excludedKeys: [...context.excludedKeys], tombstoneKeys: [...context.tombstoneKeys]
      });
      base.rows = preview.map((item) => ({ title: item.mapped.source.name, ...recipeStatus(item) }));
    }
  } catch (cause) {
    base.error = cause instanceof Error ? cause.message : 'Deze database kon niet worden gelezen.';
  }
  base.statuses = countStatuses(base.rows);
  return base;
}
