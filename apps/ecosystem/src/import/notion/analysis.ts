import type { SessionExercise } from '../../modules/kracht/domain';
import type { RowMatchConfidence } from '@ecosystem/core';
import { pageCoverage, parseNotionDatabase, type PageCoverage } from './database';
import type { ExportScan, ScannedDatabase } from './exportScan';
import { mapProfileDatabases, type RelationCount, type TargetStores } from './groeiKennis';
import type { ImportProfiles } from './profile';
import { TARGETS, type Lookups, type TargetId } from './targets';
import { countStatuses, type RowStatus } from './dryRun';
import { parseRecipeExport, RECIPE_COLUMNS } from '../../modules/voeding/migration/notion';
import { mapRecipe, previewRecipes, type PreviewItem } from '../../modules/voeding/migration/preview';
import { previewIngredientColumns, type IngredientColumnMapping } from '../../modules/voeding/migration/ingredientColumns';
import type { Ingredient, Recipe, RecipeIngredient } from '../../modules/voeding/recipes';

export interface MapperDefinition {
  id: string;
  label: string;
  knownColumns: readonly string[];
  /** Suggest this mapper only when the columns clearly fit; the owner can always choose. */
  suggests(columns: readonly string[]): boolean;
  /** Groei and Kennis: the owner maps columns to fields in a profile (A9). */
  target?: TargetId;
}

/** Mappers available in this version. The other sources follow in A15. */
export const RECIPE_MAPPER = 'notion-voeding-recipes@1';

export const MAPPERS: readonly MapperDefinition[] = [
  ...TARGETS.map((target): MapperDefinition => ({
    id: target.mapper, label: `${target.label} → ${target.module}`, knownColumns: [], suggests: () => false, target: target.id
  })),
  {
    id: RECIPE_MAPPER,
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
  /** Existing records per import target (Groei, Kennis, Sport, Kracht). */
  stores: TargetStores;
  /** Existing exercises and habits the owner matches source values to. */
  lookups: Lookups;
  excludedKeys: ReadonlySet<string>;
  tombstoneKeys: ReadonlySet<string>;
}

export interface ReviewRow {
  title: string;
  confidence: RowMatchConfidence;
  reason: string;
}

export interface StatusRow {
  ingredients?: string[];
  strengthExercises?: readonly SessionExercise[];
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
  relations: RelationCount[];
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
  context: DryRunContext,
  ingredientMappings: readonly IngredientColumnMapping[] = []
): Promise<DatabaseAnalysis> {
  const input = { csv: database.csv, pages: database.pages, databaseId: database.databaseId, databaseName: database.databaseName, exportedAt };
  const mapper = MAPPERS.find((candidate) => candidate.id === mapperId) ?? null;
  const base: DatabaseAnalysis = {
    databaseId: database.databaseId, databaseName: database.databaseName, csvPath: database.csv.path,
    usesAllCsv: database.usesAllCsv, mapperId: mapper?.id ?? null, rowCount: 0, columns: [], knownColumns: [], unknownColumns: [],
    keyKinds: { notion_page_id: 0, replacement_key: 0 }, confidences: emptyConfidences(), review: [],
    coverage: { withoutRow: [], ambiguous: [], unrecognizedPaths: [] }, attachments: database.attachments,
    statuses: countStatuses([]), rows: [], relations: [], error: null
  };
  try {
    const parsed = await parseNotionDatabase(input, { mapper: mapper?.id ?? 'geen', titleColumn: 'name-or-first' });
    base.rowCount = parsed.rows.length;
    base.columns = parsed.columns;
    const known = new Set([...(mapper?.knownColumns ?? []), ...ingredientMappings.map(mapping => mapping.column)]);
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
      const sources = await parseRecipeExport(input, ingredientMappings.map(mapping => mapping.column));
      const products = new Map(context.products.map(product => [product.id, product]));
      const productIds = new Set(products.keys());
      const importedAt = new Date().toISOString();
      const mapped = await Promise.all(sources.map(async (source, index) => {
        const cells = Object.fromEntries(parsed.normalizedColumns.map((column, i) => [column, parsed.rows[index]!.cells[i] ?? '']));
        const { lines, problems } = previewIngredientColumns(cells, ingredientMappings, productIds);
        const mixed = lines.length > 0 && source.ingredients.length > 0;
        if (mixed) problems.push('Ingrediënten staan zowel in de gekoppelde kolommen als in de receptpagina. Kies één bron.');
        const ingredients = lines.length && !mixed ? lines.map(line => ({
          name: products.get(line.productId)!.name, amount: line.amount, unit: line.unit, original: cells[line.column]!
        })) : source.ingredients;
        const result = await mapRecipe(
          { ...source, ingredients },
          context.products,
          { recipe: `droogloop-${index}`, lines: ingredients.map((_, line) => `droogloop-${index}-${line}`) },
          importedAt,
          mixed ? [] : lines.map(line => line.productId)
        );
        if (problems.length) {
          result.recipe = null;
          result.report.errors.push(...problems);
        }
        return result;
      }));
      const preview = previewRecipes(mapped, context.recipes, context.recipeLines, {
        excludedKeys: [...context.excludedKeys], tombstoneKeys: [...context.tombstoneKeys]
      });
      base.rows = preview.map((item) => ({
        title: item.mapped.source.name,
        ...recipeStatus(item),
        ingredients: item.mapped.lines.map(line => `${line.amount} ${line.unit} ${products.get(line.productId)!.name}`)
      }));
    }
  } catch (cause) {
    base.error = cause instanceof Error ? cause.message : 'Deze database kon niet worden gelezen.';
  }
  base.statuses = countStatuses(base.rows);
  return base;
}

function summarize(analysis: DatabaseAnalysis, parsed: { rows: { origin: { key: { kind: 'notion_page_id' | 'replacement_key' }; rowMatch: { confidence: RowMatchConfidence } }; title: string }[] }): void {
  analysis.rowCount = parsed.rows.length;
  for (const row of parsed.rows) {
    analysis.keyKinds[row.origin.key.kind]++;
    analysis.confidences[row.origin.rowMatch.confidence]++;
    const reason = REVIEW_REASONS[row.origin.rowMatch.confidence];
    if (reason) analysis.review.push({ title: row.title, confidence: row.origin.rowMatch.confidence, reason });
  }
  analysis.review.sort((a, b) => (a.confidence === b.confidence ? 0 : a.confidence === 'onzeker' ? -1 : 1));
}

/**
 * Dry run for the whole export. Groei and Kennis databases are mapped together, because their relations
 * cross databases; the other databases one by one. Results follow the order of the scan.
 */
export async function analyzeExport(
  scan: ExportScan,
  exportedAt: string,
  mapping: Readonly<Record<string, string>>,
  profiles: ImportProfiles,
  context: DryRunContext,
  ingredientMappings: Readonly<Record<string, readonly IngredientColumnMapping[]>> = {}
): Promise<DatabaseAnalysis[]> {
  const profileInputs = scan.databases.flatMap((database) => {
    const mapper = MAPPERS.find((candidate) => candidate.id === mapping[database.databaseId]);
    const profile = profiles.databases[database.databaseId];
    return mapper?.target && profile?.target === mapper.target ? [{ database, profile }] : [];
  });
  const profileResults = await mapProfileDatabases(profileInputs, exportedAt, context.stores,
    { excludedKeys: context.excludedKeys, tombstoneKeys: context.tombstoneKeys }, new Date().toISOString(), context.lookups);

  const results: DatabaseAnalysis[] = [];
  for (const database of scan.databases) {
    const mapperId = mapping[database.databaseId] || null;
    const mapper = MAPPERS.find((candidate) => candidate.id === mapperId);
    if (!mapper?.target) {
      results.push(await analyzeDatabase(database, exportedAt, mapperId, context, mapperId === RECIPE_MAPPER ? ingredientMappings[database.databaseId] : undefined));
      continue;
    }
    const result = profileResults.find((candidate) => candidate.databaseId === database.databaseId);
    const analysis: DatabaseAnalysis = {
      databaseId: database.databaseId, databaseName: database.databaseName, csvPath: database.csv.path,
      usesAllCsv: database.usesAllCsv, mapperId: mapper.id, rowCount: 0, columns: [], knownColumns: [], unknownColumns: [],
      keyKinds: { notion_page_id: 0, replacement_key: 0 }, confidences: emptyConfidences(), review: [],
      coverage: { withoutRow: [], ambiguous: [], unrecognizedPaths: [] }, attachments: database.attachments,
      statuses: countStatuses([]), rows: [], relations: [], error: null
    };
    if (!result) {
      analysis.error = 'Koppel eerst de velden voor deze database.';
    } else if (result.error || !result.parsed) {
      analysis.error = result.error ?? 'Deze database kon niet worden gelezen.';
    } else {
      const profile = profiles.databases[database.databaseId]!;
      const used = new Set([
        ...Object.values(profile.columns),
        ...TARGETS.find((target) => target.id === mapper.target)!.fields
          .filter((field) => field.kind === 'columns').flatMap((field) => Object.keys(profile.values[field.key] ?? {}))
      ]);
      analysis.columns = result.parsed.columns;
      analysis.knownColumns = result.parsed.normalizedColumns.filter((column) => used.has(column));
      analysis.unknownColumns = result.parsed.normalizedColumns.filter((column) => !used.has(column));
      summarize(analysis, result.parsed);
      analysis.coverage = pageCoverage(result.parsed);
      analysis.rows = result.rows.map((row) => ({
        title: row.row.title,
        status: row.status,
        reason: row.reason,
        ...(row.strengthExercises ? { strengthExercises: row.strengthExercises } : {})
      }));
      analysis.relations = result.relations;
    }
    analysis.statuses = countStatuses(analysis.rows);
    results.push(analysis);
  }
  return results;
}
