import { describe, expect, it } from 'vitest';
import { analyzeExport, type DryRunContext } from './analysis';
import { parseCheckbox, parseDate, parseList, parsePercent, parseRelation, parseUrl, Unreadable } from './convert';
import { scanExport, type ExportEntry } from './exportScan';
import { mapProfileDatabases, recordHash, type ProfileInput, type StoredRecord } from './groeiKennis';
import { emptyProfiles, newProfile, parseProfiles, type DatabaseProfile, type ImportProfiles } from './profile';
import { buildReport } from './report';

// Synthetic example export only; no real Notion data, names or values.
const GOALS = 'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1';
const ACTIONS = 'b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2';
const SOURCES = 'c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3';
const HIGHLIGHTS = 'd4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4';
const G1 = '10000000000000000000000000000001';
const G2 = '10000000000000000000000000000002';
const A1 = '20000000000000000000000000000001';
const A2 = '20000000000000000000000000000002';
const S1 = '30000000000000000000000000000001';
const H1 = '40000000000000000000000000000001';
const exportedAt = '2026-11-30';
const importedAt = '2026-11-30T12:00:00.000Z';

const entry = (path: string, content: string): ExportEntry => ({ path, size: content.length, text: async () => content });
const page = (title: string, properties: Record<string, string>) =>
  `# ${title}\n\n${Object.entries(properties).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join('\n')}\n`;

function files(): ExportEntry[] {
  return [
    entry(`E/Doelen ${GOALS}_all.csv`,
      `Naam,Fase,Klaar voor,Hoofd\nFitter worden,Loopt,"November 30, 2026",\nEerste 5 km,Loopt,2026/12/15,"Fitter worden (Doelen/Fitter%20worden%20${G1}.md)"\nZonder pagina,Onbekende fase,,\n`),
    entry(`E/Doelen/Fitter worden ${G1}.md`, page('Fitter worden', { Fase: 'Loopt', 'Klaar voor': 'November 30, 2026' })),
    entry(`E/Doelen/Eerste 5 km ${G2}.md`, page('Eerste 5 km', { Fase: 'Loopt', 'Klaar voor': '2026/12/15', Hoofd: `Fitter worden (Doelen/Fitter%20worden%20${G1}.md)` })),
    entry(`E/Acties ${ACTIONS}_all.csv`,
      `Naam,Gedaan,Op,Doel\nSchoenen kopen,Yes,"December 1, 2026","Fitter worden (../Doelen/Fitter%20worden%20${G1}.md), Zonder pagina"\nSchema maken,Yes,,\n`),
    entry(`E/Acties/Schoenen kopen ${A1}.md`, page('Schoenen kopen', { Gedaan: 'Yes', Op: 'December 1, 2026', Doel: `Fitter worden (../Doelen/Fitter%20worden%20${G1}.md), Zonder pagina` })),
    entry(`E/Acties/Schema maken ${A2}.md`, page('Schema maken', { Gedaan: 'Yes' })),
    entry(`E/Bronnen ${SOURCES}_all.csv`, `Naam,Soort,Score,Link\nVoorbeeldboek,Boek,4,https://example.org/boek\n`),
    entry(`E/Bronnen/Voorbeeldboek ${S1}.md`, page('Voorbeeldboek', { Soort: 'Boek', Score: '4', Link: 'https://example.org/boek' })),
    entry(`E/Highlights ${HIGHLIGHTS}_all.csv`, `Tekst,Bron\nKleine stappen tellen,"Voorbeeldboek (https://www.notion.so/Voorbeeldboek-${S1}?pvs=21)"\n`),
    entry(`E/Highlights/Kleine stappen tellen ${H1}.md`, page('Kleine stappen tellen', { Bron: `Voorbeeldboek (https://www.notion.so/Voorbeeldboek-${S1}?pvs=21)` }))
  ];
}

const goalProfile: DatabaseProfile = {
  target: 'goals',
  columns: { title: 'Naam', status: 'Fase', targetDate: 'Klaar voor', parentId: 'Hoofd' },
  values: { status: { Loopt: 'actief' } }
};
const actionProfile: DatabaseProfile = {
  target: 'actions',
  columns: { title: 'Naam', status: 'Gedaan', doneAt: 'Op', goalId: 'Doel' },
  values: {}
};
const sourceProfile: DatabaseProfile = {
  target: 'sources',
  columns: { title: 'Naam', type: 'Soort', rating: 'Score', url: 'Link' },
  values: { type: { Boek: 'boek' } }
};
const highlightProfile: DatabaseProfile = { target: 'highlights', columns: { text: 'Tekst', sourceId: 'Bron' }, values: {} };

async function inputs(overrides: Partial<Record<string, DatabaseProfile>> = {}): Promise<ProfileInput[]> {
  const scan = await scanExport(files());
  const profiles: Record<string, DatabaseProfile> = { [GOALS]: goalProfile, [ACTIONS]: actionProfile, [SOURCES]: sourceProfile, [HIGHLIGHTS]: highlightProfile, ...overrides } as Record<string, DatabaseProfile>;
  return scan.databases.map((database) => ({ database, profile: profiles[database.databaseId]! }));
}

describe('conversie van Notion-waarden', () => {
  it('leest datums zoals Notion ze exporteert en weigert bereiken en onzin', () => {
    expect(parseDate('November 30, 2026')).toBe('2026-11-30');
    expect(parseDate('Nov 3, 2026 10:00 AM')).toBe('2026-11-03');
    expect(parseDate('2026/12/05')).toBe('2026-12-05');
    expect(parseDate('2026-12-05T08:00:00.000Z')).toBe('2026-12-05');
    expect(parseDate('5 december 2026')).toBe('2026-12-05');
    expect(parseDate('  ')).toBeNull();
    expect(() => parseDate('November 30, 2026 → December 2, 2026')).toThrow(Unreadable);
    expect(() => parseDate('February 30, 2026')).toThrow(Unreadable);
    expect(() => parseDate('volgende week')).toThrow(Unreadable);
  });

  it('leest percentages, vinkjes, lijsten en links zonder te raden', () => {
    expect(parsePercent('75%')).toBe(75);
    expect(parsePercent('40')).toBe(40);
    expect(() => parsePercent('0.75')).toThrow(Unreadable);
    expect(() => parsePercent('120%')).toThrow(Unreadable);
    expect(parseCheckbox('Yes')).toBe(true);
    expect(parseCheckbox('')).toBe(false);
    expect(() => parseCheckbox('misschien')).toThrow(Unreadable);
    expect(parseList('a, b,,a , c')).toEqual(['a', 'b', 'c']);
    expect(() => parseUrl('example.org')).toThrow(Unreadable);
  });

  it('haalt pagina-ID’s uit relatiecellen en meldt namen zonder ID', () => {
    expect(parseRelation(`X (Map/X%20${G1}.md), Y (https://www.notion.so/Y-${G2}?pvs=21)`)).toEqual({ pageIds: [G1, G2], unresolved: false });
    expect(parseRelation(`X (Map/X%20${G1}.md), Alleen een naam`)).toEqual({ pageIds: [G1], unresolved: true });
    const uuid = S1.replace(/^(........)(....)(....)(....)(............)$/u, '$1-$2-$3-$4-$5');
    expect(parseRelation(`Titel, met komma (https://app.notion.com/p/${uuid}), Zelfde (Map/X%20${S1}.md)`))
      .toEqual({ pageIds: [S1], unresolved: false });
    expect(parseRelation(`Naam ${G1}, Buiten Notion (https://example.org/${G2})`))
      .toEqual({ pageIds: [], unresolved: true });
    expect(parseRelation('')).toEqual({ pageIds: [], unresolved: false });
  });
});

describe('mappers voor Groei en Kennis', () => {
  it('zet rijen om met het profiel en legt relaties in een tweede ronde', async () => {
    const [goals, actions, sources, highlights] = await mapProfileDatabases(await inputs(), exportedAt, {}, {}, importedAt).then((results) =>
      [GOALS, ACTIONS, SOURCES, HIGHLIGHTS].map((id) => results.find((result) => result.databaseId === id)!));

    expect(goals!.rows.map((row) => [row.row.title, row.status])).toEqual([
      ['Fitter worden', 'nieuw'], ['Eerste 5 km', 'nieuw'], ['Zonder pagina', 'overgeslagen']
    ]);
    const [fit, fiveK] = goals!.rows;
    expect(fit!.record).toMatchObject({ title: 'Fitter worden', status: 'actief', targetDate: '2026-11-30', parentId: null, progress: 0 });
    expect(fiveK!.record).toMatchObject({ targetDate: '2026-12-15', parentId: fit!.record!.id });
    expect(goals!.rows[2]!.reason).toContain('Status: waarde niet gekoppeld niet leesbaar');

    // "Gedaan" is a checkbox column, mapped to the status enum: Yes is not a mapped value, so skipped.
    expect(actions!.rows.every((row) => row.status === 'overgeslagen')).toBe(true);

    expect(sources!.rows[0]!.record).toMatchObject({ title: 'Voorbeeldboek', type: 'boek', rating: 4, url: 'https://example.org/boek', status: 'wil ik', creatorIds: [] });
    expect(highlights!.rows[0]!.record).toMatchObject({ text: 'Kleine stappen tellen', sourceId: sources!.rows[0]!.record!.id });
    expect(highlights!.relations).toEqual([{ field: 'sourceId', label: 'Bron', fromExport: 1, missing: 0, viaUnconfirmedMatch: 0 }]);
    expect(goals!.relations).toEqual([{ field: 'parentId', label: 'Hoofddoel', fromExport: 1, missing: 0, viaUnconfirmedMatch: 0 }]);
  });

  it('een afgeronde actie zonder datum wordt overgeslagen; relaties zonder pagina-ID ontbreken', async () => {
    const profile: DatabaseProfile = { ...actionProfile, values: { status: { Yes: 'klaar', '': 'open' } } };
    const results = await mapProfileDatabases(await inputs({ [ACTIONS]: profile }), exportedAt, {}, {}, importedAt);
    const actions = results.find((result) => result.databaseId === ACTIONS)!;
    const goals = results.find((result) => result.databaseId === GOALS)!;
    expect(goals.rows[0]!.record).not.toBeNull();
    expect(actions.rows[0]).toMatchObject({ status: 'overgeslagen', record: null, reason: expect.stringContaining('bronverwijzing is niet eenduidig') });
    expect(actions.rows[1]).toMatchObject({ status: 'overgeslagen', reason: 'Afgeronde actie zonder datum van afronden.' });
    // "Zonder pagina" is only a name in the relation cell.
    expect(actions.relations).toEqual([{ field: 'goalId', label: 'Doel', fromExport: 1, missing: 1, viaUnconfirmedMatch: 0 }]);
  });

  it('een relatie naar een rij met een vervangende sleutel of naar een ander soort record wordt niet gelegd', async () => {
    const wrongTarget: DatabaseProfile = { ...highlightProfile, columns: { text: 'Tekst' } };
    const results = await mapProfileDatabases(await inputs({ [HIGHLIGHTS]: wrongTarget }), exportedAt, {}, {}, importedAt);
    expect(results.find((result) => result.databaseId === HIGHLIGHTS)!.relations).toEqual([]);
    const crossed: DatabaseProfile = { target: 'insights', columns: { title: 'Tekst', sourceId: 'Bron' }, values: {} };
    const insight = (await mapProfileDatabases((await inputs({ [HIGHLIGHTS]: crossed })).filter((input) => input.database.databaseId === HIGHLIGHTS), exportedAt, {}, {}, importedAt))[0]!;
    // The source database is not part of this run, so the relation cannot be resolved.
    expect(insight.relations[0]).toMatchObject({ fromExport: 0, missing: 1 });
    expect(insight.rows[0]).toMatchObject({ status: 'overgeslagen', record: null, reason: expect.stringContaining('gekoppeld record ontbreekt') });
  });

  it('gebruikt de eerdere Notion-sleutel van een bestaand record als relatie', async () => {
    const all = await inputs();
    const [exported] = await mapProfileDatabases(all.filter(input => input.profile.target === 'sources'), exportedAt, {}, {}, importedAt);
    const original = exported!.rows[0]!;
    const record = { ...original.record, id: 'existing-book' };
    const [highlight] = await mapProfileDatabases(all.filter(input => input.profile.target === 'highlights'), exportedAt, {
      sources: [{ ...record, origin: {
        ...original.row.origin,
        key: { kind: 'notion_page_id', value: G1 },
        previousKeys: [original.row.origin.key],
        importedAt,
        importedHash: await recordHash(record)
      } }]
    }, {}, importedAt);
    expect(highlight!.rows[0]!.record).toMatchObject({ sourceId: 'existing-book' });
    expect(highlight!.relations[0]).toMatchObject({ fromExport: 1, missing: 0 });
  });

  it('blokkeert een relatie naar een dubbele pagina-ID uit twee bronbestanden', async () => {
    const all = await inputs();
    const source = all.find(input => input.profile.target === 'sources')!;
    const results = await mapProfileDatabases([
      ...all,
      { ...source, database: { ...source.database, databaseId: 'e'.repeat(32) } }
    ], exportedAt, {}, {}, importedAt);
    expect(results.filter(result => result.target.id === 'sources').map(result => result.rows[0]!.status)).toEqual(['fout', 'fout']);
    expect(results.find(result => result.target.id === 'highlights')!.rows[0]).toMatchObject({ status: 'overgeslagen', record: null });
  });

  it('blokkeert indirecte afhankelijkheden als een bronrecord bij validatie afvalt', async () => {
    const all = await inputs();
    const input = all.find(item => item.profile.target === 'goals')!;
    const g3 = '10000000000000000000000000000003';
    const missing = '10000000000000000000000000000004';
    const g1Relation = `Ontbreekt (Map/Ontbreekt%20${missing}.md)`;
    const g2Relation = `Eerste 5 km (Doelen/Eerste%205%20km%20${G2}.md)`;
    const database = {
      ...input.database,
      csv: { ...input.database.csv, content: input.database.csv.content
        .replace('November 30, 2026",', `November 30, 2026","${g1Relation}"`)
        + `Derde doel,Loopt,,"${g2Relation}"\n` },
      pages: [
        ...input.database.pages.map(file => file.path.includes(G1)
          ? { ...file, content: page('Fitter worden', { Fase: 'Loopt', 'Klaar voor': 'November 30, 2026', Hoofd: g1Relation }) }
          : file),
        { path: `E/Doelen/Derde doel ${g3}.md`, content: page('Derde doel', { Fase: 'Loopt', Hoofd: g2Relation }) }
      ]
    };
    const [goals] = await mapProfileDatabases([{ ...input, database }], exportedAt, {
      // The dry-run ID for the first row collides outside the destination store.
      sources: [{ id: 'nieuw-0-0' }]
    }, {}, importedAt);
    expect(goals!.rows.filter(row => row.row.title !== 'Zonder pagina').map(row => [row.status, row.record]))
      .toEqual(Array.from({ length: 3 }, () => ['overgeslagen', null]));
    expect(goals!.relations[0]).toMatchObject({ fromExport: 0, missing: 3 });
  });

  it('vraagt eerst de verplichte velden en een kolom die in de export staat', async () => {
    const [noTitle] = await mapProfileDatabases([{ ...(await inputs()).find((input) => input.database.databaseId === GOALS)!, profile: { target: 'goals', columns: {}, values: {} } }], exportedAt, {}, {}, importedAt);
    expect(noTitle!.error).toBe('Koppel eerst: Titel.');
    const [missing] = await mapProfileDatabases([{ ...(await inputs()).find((input) => input.database.databaseId === GOALS)!, profile: { ...goalProfile, columns: { title: 'Naam', area: 'Bestaat niet' } } }], exportedAt, {}, {}, importedAt);
    expect(missing!.error).toBe('De gekoppelde kolom voor Levensgebied staat niet in deze export.');
  });

  it('een tweede import herkent eerder geïmporteerde records en verwijst ernaar', async () => {
    const first = await mapProfileDatabases(await inputs(), exportedAt, {}, {}, importedAt);
    const goals = first.find((result) => result.databaseId === GOALS)!;
    const stored: StoredRecord[] = await Promise.all(goals.rows.filter((row) => row.record).map(async (row, index) => {
      const record: StoredRecord = { ...row.record!, id: `goal-${index}` };
      if (record.parentId) record.parentId = 'goal-0';
      return { ...record, origin: { ...row.row.origin, importedAt, importedHash: await recordHash(record) } };
    }));
    stored[1] = { ...stored[1]!, measure: 'Zelf aangepast' };
    const second = await mapProfileDatabases(await inputs({ [ACTIONS]: { ...actionProfile, values: { status: { Yes: 'klaar', '': 'open' } } } }), exportedAt, { goals: stored }, {}, importedAt);
    const goalsAgain = second.find((result) => result.databaseId === GOALS)!;
    expect(goalsAgain.rows.map((row) => row.status)).toEqual(['ongewijzigd', 'lokaal_gewijzigd', 'nieuwe_kandidaat']);
    expect(second.find((result) => result.databaseId === ACTIONS)!.rows[0]).toMatchObject({ status: 'overgeslagen', record: null });
    const child = goalsAgain.rows[1]!;
    expect(child.status).toBe('lokaal_gewijzigd');
  });

  it('een dagelijkse gewoonte krijgt altijd zeven keer per week', async () => {
    const habits: DatabaseProfile = { target: 'habits', columns: { title: 'Naam', frequency: 'Fase', weeklyTarget: 'Klaar voor' }, values: { frequency: { Loopt: 'dagelijks' } } };
    const [result] = await mapProfileDatabases([{ ...(await inputs()).find((input) => input.database.databaseId === GOALS)!, profile: { ...habits, columns: { title: 'Naam', frequency: 'Fase' } } }], exportedAt, {}, {}, importedAt);
    expect(result!.rows[0]!.record).toMatchObject({ frequency: 'dagelijks', weeklyTarget: 7, archived: false });
  });
});

describe('importprofiel', () => {
  it('controleert velden en app-waarden en laat Notion-namen vrij', () => {
    const profiles: ImportProfiles = { ...emptyProfiles(), databases: { [GOALS]: goalProfile } };
    expect(parseProfiles(JSON.parse(JSON.stringify(profiles)))).toEqual(profiles);
    expect(() => parseProfiles({ ...profiles, databases: { [GOALS]: { ...goalProfile, columns: { onbekend: 'X' } } } })).toThrow('onbekend veld');
    expect(() => parseProfiles({ ...profiles, databases: { [GOALS]: { ...goalProfile, values: { status: { Loopt: 'bijna' } } } } })).toThrow('onbekende waarde');
    expect(() => parseProfiles({ format: 'iets anders' })).toThrow('geen geldig importprofiel');
    expect(newProfile('highlights', 'Tekst')).toEqual({ target: 'highlights', columns: { text: 'Tekst' }, values: {} });
  });
});

describe('droogloop over de hele export', () => {
  it('combineert profielen met de andere databases en het overzicht noemt relaties maar geen celwaarden', async () => {
    const scan = await scanExport(files());
    const profiles: ImportProfiles = { ...emptyProfiles(), databases: { [GOALS]: goalProfile, [SOURCES]: sourceProfile, [HIGHLIGHTS]: highlightProfile } };
    const mapping = { [GOALS]: 'notion-groei-goals@1', [SOURCES]: 'notion-kennis-sources@1', [HIGHLIGHTS]: 'notion-kennis-highlights@1', [ACTIONS]: '' };
    const context: DryRunContext = { recipes: [], recipeLines: [], products: [], stores: {}, lookups: { exercises: [], habits: [] }, excludedKeys: new Set(), tombstoneKeys: new Set() };
    const analyses = await analyzeExport(scan, exportedAt, mapping, profiles, context);
    expect(analyses.map((analysis) => [analysis.databaseName, analysis.statuses.nieuw, analysis.statuses.overgeslagen])).toEqual([
      ['Acties', 0, 2], ['Bronnen', 1, 0], ['Doelen', 2, 1], ['Highlights', 1, 0]
    ]);
    expect(analyses[2]!.knownColumns).toEqual(['Naam', 'Fase', 'Klaar voor', 'Hoofd']);
    const report = buildReport(scan, analyses, exportedAt, new Date(importedAt));
    expect(report).toContain('Relatie Hoofddoel: 1 uit de export, 0 ontbrekend in de bronexport');
    expect(report).not.toMatch(/2026-12-15|November 30|example\.org/u);
  });
});
