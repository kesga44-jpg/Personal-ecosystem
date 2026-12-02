import { describe, expect, it } from 'vitest';
import type { ImportKey } from '@ecosystem/core';
import { analyzeDatabase, suggestMapper, type DryRunContext } from './analysis';
import { pageCoverage, parseNotionDatabase } from './database';
import { classifyRows, countStatuses, type ExistingImport } from './dryRun';
import { MAX_TEXT_BYTES, resolveLink, scanExport, type ExportEntry } from './exportScan';
import { buildReport } from './report';

// Synthetic example export only; no real Notion data.
const DB = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const DB2 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const P1 = '11111111111111111111111111111111';
const P2 = '22222222222222222222222222222222';
const P3 = '33333333333333333333333333333333';
const exportedAt = '2026-11-30';

function entry(path: string, content = '', size = content.length): ExportEntry {
  return { path, size, text: async () => content };
}

const recipeCsv = 'Naam,Porties,Categorie,Tags\nVoorbeeldpap,2,ontbijt,snel\nTestsoep,4,diner,\n';
const pap = `# Voorbeeldpap\n\nPorties: 2\nCategorie: ontbijt\nTags: snel\n\n## Ingrediënten\n\n- 100 g Havermout\n\n## Bereiding\n\n1. Koken.\n`;

const exportEntries: ExportEntry[] = [
  entry(`Export/Recepten ${DB}.csv`, 'Naam\nVoorbeeldpap\n'),
  entry(`Export/Recepten ${DB}_all.csv`, recipeCsv),
  entry(`Export/Recepten/Voorbeeldpap ${P1}.md`, pap),
  entry(`Export/Recepten/Voorbeeldpap/foto.png`, '', 1200),
  entry(`Export/Recepten/Voorbeeldpap/Subpagina ${P3}.md`, '# Subpagina\n'),
  entry(`Export/Doelen ${DB2}_all.csv`, `Doel,Status,Gerelateerd\nFit worden,Actief,"Ontbrekend (Elders%20${P2}.md)"\n`),
  entry(`Export/Doelen ${DB2}/Fit worden ${P2}.md`, `# Fit worden\n\nStatus: Actief\n\nZie [recept](../Recepten/Voorbeeldpap%20${P1}.md) en [weg](Weg%20${P3}.md).\n`),
  entry(`Export/Notities ${P3}.md`, '# Notities\n'),
  entry('Export/Part-2.zip', '', 10),
  entry(`Export/Groot ${DB}.md`, '', MAX_TEXT_BYTES + 1)
];

describe('herkenning van de export', () => {
  it('herkent databases, kiest _all.csv en zoekt de map met en zonder ID', async () => {
    const scan = await scanExport(exportEntries);
    expect(scan.databases.map((database) => [database.databaseName, database.databaseId, database.usesAllCsv, database.folder])).toEqual([
      ['Doelen', DB2, true, `Export/Doelen ${DB2}`],
      ['Recepten', DB, true, 'Export/Recepten']
    ]);
    expect(scan.databases[1]!.pages.map((page) => page.path)).toEqual([`Export/Recepten/Voorbeeldpap ${P1}.md`]);
    expect(scan.databases[1]!.attachments).toBe(1);
    expect(scan.standalonePages).toEqual([`Export/Notities ${P3}.md`]);
    expect(scan.nestedZips).toEqual(['Export/Part-2.zip']);
    expect(scan.tooLarge).toEqual([`Export/Groot ${DB}.md`]);
    expect(scan.totalFiles).toBe(exportEntries.length);
  });

  it('meldt verwijzingen naar pagina’s die niet in de export staan, ook in CSV-relaties', async () => {
    const scan = await scanExport(exportEntries);
    expect(scan.missingLinks).toEqual([
      { from: `Export/Doelen ${DB2}_all.csv`, target: `Elders%20${P2}.md` },
      { from: `Export/Doelen ${DB2}/Fit worden ${P2}.md`, target: `Weg%20${P3}.md` }
    ]);
  });

  it('lost relatieve paden op en weigert paden buiten de export', () => {
    expect(resolveLink('A/B', '../C%20d.md')).toBe('A/C d.md');
    expect(resolveLink('A', './x/../y.md')).toBe('A/y.md');
    expect(resolveLink('', '../buiten.md')).toBeNull();
  });
});

describe('database lezen', () => {
  it('valt terug op de eerste kolom als titel; de receptmapper eist Naam', async () => {
    const input = { csv: { path: 'd.csv', content: 'Doel,Status\nFit worden,Actief\n' }, pages: [], databaseId: DB2, databaseName: 'Doelen', exportedAt };
    const parsed = await parseNotionDatabase(input, { mapper: 'test@1', titleColumn: 'name-or-first' });
    expect(parsed.titleIndex).toBe(0);
    expect(parsed.rows[0]!.title).toBe('Fit worden');
    expect(parsed.rows[0]!.origin.key.kind).toBe('replacement_key');
    await expect(parseNotionDatabase(input, { mapper: 'test@1', titleColumn: 'name' })).rejects.toThrow('Name of Naam');
  });

  it('geeft pagina’s zonder rij en dubbelzinnige pagina’s apart terug', async () => {
    const pages = [
      { path: `d/Los ${P1}.md`, content: '# Los\n' },
      { path: `d/Twee ${P2}.md`, content: '# Twee\n' },
      { path: `d/Twee ${P3}.md`, content: '# Twee\n' },
      { path: 'd/zonder-id.md', content: '# X\n' }
    ];
    const parsed = await parseNotionDatabase(
      { csv: { path: 'd.csv', content: 'Naam\nTwee\nTwee\n' }, pages, databaseId: DB, databaseName: 'D', exportedAt },
      { mapper: 'test@1', titleColumn: 'name' }
    );
    const coverage = pageCoverage(parsed);
    expect(coverage.withoutRow.map((page) => page.id)).toEqual([P1]);
    expect(coverage.ambiguous.map((page) => page.id)).toEqual([P2, P3]);
    expect(coverage.unrecognizedPaths).toEqual(['d/zonder-id.md']);
  });
});

const pageKey = (value: string): ImportKey => ({ kind: 'notion_page_id', value });
const rk = (n: string): ImportKey => ({
  kind: 'replacement_key', value: `rk1:${n.repeat(64)}`, version: 'rk1', normalization: 'notion-csv-1',
  databaseId: DB, columns: [], cells: [], occurrence: 1
});
const existing = (recordId: string, key: ImportKey, sourceHash: string, changed = false, previousKeys?: ImportKey[]): ExistingImport => ({
  recordId, currentHash: changed ? 'handmatig' : 'geimporteerd',
  origin: { key, databaseId: DB, sourceHash, importedHash: 'geimporteerd', ...(previousKeys ? { previousKeys } : {}) }
});

describe('droogloop volgens ADR 0025 § 4', () => {
  it('geeft per situatie precies de juiste status', () => {
    const rows = [
      { key: pageKey(P1), databaseId: DB, sourceHash: 'h1' },
      { key: pageKey(P2), databaseId: DB, sourceHash: 'h2-nieuw' },
      { key: pageKey(P3), databaseId: DB, sourceHash: 'h3-nieuw' },
      { key: pageKey('4'.repeat(32)), databaseId: DB, sourceHash: 'h4' },
      { key: pageKey('5'.repeat(32)), databaseId: DB, sourceHash: 'h5' },
      { key: pageKey('6'.repeat(32)), databaseId: DB, sourceHash: 'h6' },
      { key: rk('a'), databaseId: DB, sourceHash: 'ha' },
      { key: pageKey('7'.repeat(32)), databaseId: DB, sourceHash: 'h7' },
      { key: rk('b'), databaseId: DB2, sourceHash: 'hb' }
    ];
    const records = [
      existing('r1', pageKey(P1), 'h1'),
      existing('r2', pageKey(P2), 'h2'),
      existing('r3', pageKey(P3), 'h3', true),
      existing('r4', pageKey('4'.repeat(32)), 'h4', true),
      existing('r8', pageKey('8'.repeat(32)), 'h8'),
      existing('r9', pageKey('9'.repeat(32)), 'h7', false, [pageKey('7'.repeat(32))])
    ];
    const result = classifyRows(rows, records, {
      excludedKeys: new Set(['5'.repeat(32)]),
      tombstoneKeys: new Set(['6'.repeat(32)])
    });
    expect(result.rows.map((row) => row.status)).toEqual([
      'ongewijzigd', 'bijgewerkt', 'conflict', 'lokaal_gewijzigd', 'uitgesloten', 'eerder_verwijderd',
      'nieuwe_kandidaat', 'ongewijzigd', 'nieuw'
    ]);
    expect(result.rows[7]!.recordId).toBe('r9');
    expect(result.notInExport).toEqual(['r8']);
  });

  it('geeft een fout bij een dubbele sleutel in de export of bij twee bestaande records', () => {
    const dup = classifyRows([
      { key: pageKey(P1), databaseId: DB, sourceHash: 'x' },
      { key: pageKey(P1), databaseId: DB, sourceHash: 'y' }
    ], []);
    expect(dup.rows.map((row) => row.status)).toEqual(['fout', 'fout']);
    const twice = classifyRows([{ key: pageKey(P1), databaseId: DB, sourceHash: 'x' }], [
      existing('a', pageKey(P1), 'x'), existing('b', pageKey(P2), 'x', false, [pageKey(P1)])
    ]);
    expect(twice.rows[0]!.status).toBe('fout');
  });

  it('een tweede import met dezelfde export geeft alleen ongewijzigd, lokaal gewijzigd en uitgesloten', () => {
    const rows = [P1, P2, P3].map((id, index) => ({ key: pageKey(id), databaseId: DB, sourceHash: `h${index}` }));
    const records = [existing('r1', pageKey(P1), 'h0'), existing('r2', pageKey(P2), 'h1', true)];
    const result = classifyRows(rows, records, { excludedKeys: new Set([P3]) });
    expect(countStatuses(result.rows)).toMatchObject({ ongewijzigd: 1, lokaal_gewijzigd: 1, uitgesloten: 1, nieuw: 0, bijgewerkt: 0, conflict: 0 });
    expect(result.notInExport).toEqual([]);
  });
});

const emptyContext: DryRunContext = { recipes: [], recipeLines: [], products: [], stores: {}, lookups: { exercises: [], habits: [] }, excludedKeys: new Set(), tombstoneKeys: new Set() };

describe('analyse en overzicht', () => {
  it('stelt de receptmapper alleen voor als de kolommen passen', () => {
    expect(suggestMapper(['Naam', 'Porties'])).toBe('notion-voeding-recipes@1');
    expect(suggestMapper(['Doel', 'Status'])).toBeNull();
  });

  it('doet een droogloop zonder mapper en met de receptmapper, zonder iets te schrijven', async () => {
    const scan = await scanExport(exportEntries);
    const [goals, recipes] = scan.databases;
    const goalAnalysis = await analyzeDatabase(goals!, exportedAt, null, emptyContext);
    expect(goalAnalysis.mapperId).toBeNull();
    expect(goalAnalysis.statuses.overgeslagen).toBe(1);
    expect(goalAnalysis.unknownColumns).toEqual(['Doel', 'Status', 'Gerelateerd']);

    const recipeAnalysis = await analyzeDatabase(recipes!, exportedAt, 'notion-voeding-recipes@1', emptyContext);
    expect(recipeAnalysis.error).toBeNull();
    expect(recipeAnalysis.rowCount).toBe(2);
    expect(recipeAnalysis.keyKinds).toEqual({ notion_page_id: 1, replacement_key: 1 });
    expect(recipeAnalysis.unknownColumns).toEqual([]);
    // No products exist, so both rows need review and are skipped; nothing is new by guessing.
    expect(recipeAnalysis.statuses.overgeslagen).toBe(2);
    expect(recipeAnalysis.rows[0]!.reason).toContain('Nieuw ingrediënt');
  });

  it('toont koppelingen die controle vereisen en vangt een kapotte database af', async () => {
    const pages = [
      { path: `R/Twee ${P1}.md`, content: '# Twee\n\nPorties: 1\n' },
      { path: `R/Twee ${P2}.md`, content: '# Twee\n\nPorties: 2\n' },
      { path: `R/Drie ${P3}.md`, content: '# Drie\n' }
    ];
    const database = { databaseId: DB, databaseName: 'R', csv: { path: 'R.csv', content: 'Naam,Porties\nTwee,1\nTwee,2\n' }, usesAllCsv: true, folder: 'R', pages, attachments: 0 };
    const analysis = await analyzeDatabase(database, exportedAt, null, emptyContext);
    expect(analysis.review.map((row) => row.confidence)).toEqual(['aannemelijk', 'aannemelijk']);
    expect(analysis.keyKinds).toEqual({ notion_page_id: 2, replacement_key: 0 });
    expect(analysis.coverage.withoutRow.map((page) => page.id)).toEqual([P3]);

    const broken = await analyzeDatabase({ ...database, csv: { path: 'R.csv', content: 'Naam\n"kapot' } }, exportedAt, null, emptyContext);
    expect(broken.error).toBe('Niet-afgesloten CSV-aanhaling.');
  });

  it('het overzicht bevat titels en aantallen maar geen bedragen of gezondheidswaarden', async () => {
    const csv = 'Naam,Porties,Bedrag,Energie\nGeheimgerecht,2,"€ 12,34",250 kcal\n';
    const scan = await scanExport([entry(`E/Recepten ${DB}_all.csv`, csv)]);
    const analysis = await analyzeDatabase(scan.databases[0]!, exportedAt, 'notion-voeding-recipes@1', emptyContext);
    const report = buildReport(scan, [analysis], exportedAt, new Date('2026-11-30T12:00:00Z'));
    expect(report).toContain('er is niets geschreven');
    expect(report).toContain('Geheimgerecht');
    expect(report).toContain('Kolommen zonder mapping: Bedrag, Energie');
    expect(report).not.toMatch(/12,34|250|kcal/u);
  });
});
