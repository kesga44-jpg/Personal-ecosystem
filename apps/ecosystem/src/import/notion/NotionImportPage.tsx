import { useState } from 'react';
import { summarizeImportCoverage } from './coverage';
import { CONFIDENCE_LABELS, normalizeColumnName } from '@ecosystem/core';
import { openLocalDatabase } from '@ecosystem/storage';
import { Button, Card, ErrorBanner, Field, PageHeader, StatusPill } from '@ecosystem/ui';
import { databaseConfig as dagboekConfig } from '../../modules/dagboek/storage';
import { databaseConfig as duurConfig } from '../../modules/duur/storage';
import { databaseConfig as lichaamConfig } from '../../modules/lichaam/storage';
import { databaseConfig as sidequestConfig } from '@ecosystem/sidequest/App';
import { databaseConfig as financienConfig } from '../../modules/financien/storage';
import { databaseConfig as groeiConfig } from '../../modules/groei/storage';
import { databaseConfig as krachtConfig } from '../../modules/kracht/storage';
import { allExercises } from '../../modules/kracht/domain';
import type { Exercise } from '../../modules/kracht/exercises';
import { databaseConfig as sportConfig } from '@ecosystem/sportapp/App';
import { databaseConfig as voedingConfig } from '../../modules/voeding/storage';
import type { Ingredient, Recipe, RecipeIngredient } from '../../modules/voeding/recipes';
import { analyzeExport, MAPPERS, RECIPE_MAPPER, suggestMapper, type DatabaseAnalysis, type DryRunContext } from './analysis';
import { parseCsv } from './database';
import { ROW_STATUS_LABELS, type RowStatus } from './dryRun';
import { entriesFromFiles, scanExport, type ExportScan } from './exportScan';
import type { StoredRecord, TargetStores } from './groeiKennis';
import { loadProfiles, newProfile, parseProfiles, saveProfiles, type ImportProfiles } from './profile';
import type { IngredientColumnMapping } from '../../modules/voeding/migration/ingredientColumns';
import { RecipeIngredientEditor } from './RecipeIngredientEditor';
import { ManualPreviewCard } from './ManualPreviewCard';
import { ProfileEditor, readColumns } from './ProfileEditor';
import { buildReport, reportFileName } from './report';
import type { Lookups } from './targets';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function columnsOf(csv: string): string[] {
  try {
    return (parseCsv(csv)[0] ?? []).map(normalizeColumnName);
  } catch {
    return [];
  }
}

function titleColumn(columns: readonly string[]): string | undefined {
  return columns.find((column) => column === 'Name' || column === 'Naam') ?? columns[0];
}

/** Read the Voeding and Groei data the dry run compares against. Read only. */
async function readContext(): Promise<DryRunContext> {
  const voeding = await openLocalDatabase(voedingConfig);
  let recipes: Recipe[], recipeLines: RecipeIngredient[], products: Ingredient[];
  try {
    [recipes, recipeLines, products] = await Promise.all([
      voeding.list<Recipe>('recipes'),
      voeding.list<RecipeIngredient>('recipeIngredients'),
      voeding.list<Ingredient>('products')
    ]);
  } finally {
    voeding.close();
  }
  const stores: TargetStores = {
    ...await readStores(groeiConfig, ['goals', 'skills', 'habits', 'actions', 'evaluations', 'sources', 'creators', 'studyPrograms', 'learningLog', 'highlights', 'insights', 'habitChecks']),
    ...await readStores(financienConfig, ['transactions', 'investmentPlans']),
    ...await readStores(sportConfig, ['activities']),
    ...await readStores(krachtConfig, ['sessions', 'exercises']),
    ...await readStores(duurConfig, ['workouts']),
    ...await readStores(dagboekConfig, ['entries']),
    ...await readStores(lichaamConfig, ['days']),
    ...await readStores(sidequestConfig, ['quests']),
    products: products.map(product => ({ ...product }))
  };
  return { recipes, recipeLines, products, stores, lookups: await readLookups(), excludedKeys: new Set(), tombstoneKeys: new Set() };
}

async function readStores<K extends keyof TargetStores>(config: Parameters<typeof openLocalDatabase>[0], names: readonly K[]): Promise<TargetStores> {
  const database = await openLocalDatabase(config);
  try {
    const result: TargetStores = {};
    for (const name of names) result[name] = await database.list<StoredRecord>(name);
    return result;
  } finally {
    database.close();
  }
}

/** Exercises (Kracht) and habits (Groei) the owner can match source values to. Read only. */
async function readLookups(): Promise<Lookups> {
  const kracht = await openLocalDatabase(krachtConfig);
  let own: Exercise[];
  try {
    own = await kracht.list<Exercise>('exercises');
  } finally {
    kracht.close();
  }
  const habits = (await readStores(groeiConfig, ['habits'])).habits ?? [];
  return {
    exercises: allExercises(own).map((exercise) => ({ id: exercise.id, label: exercise.name, kind: exercise.kind })),
    habits: habits.filter((habit) => !habit.archived).map((habit) => ({ id: habit.id, label: String(habit.title) }))
  };
}

function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export default function NotionImportPage() {
  const [scan, setScan] = useState<ExportScan | null>(null);
  const [exportedAt, setExportedAt] = useState(today);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [profiles, setProfiles] = useState<ImportProfiles>(loadProfiles);
  const [lookups, setLookups] = useState<Lookups>({ exercises: [], habits: [] });
  const [products, setProducts] = useState<Ingredient[]>([]);
  const [ingredientMappings, setIngredientMappings] = useState<Record<string, IngredientColumnMapping[]>>({});
  const [analyses, setAnalyses] = useState<DatabaseAnalysis[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function choose(files: FileList | null) {
    setError('');
    setScan(null);
    setIngredientMappings({});
    setAnalyses(null);
    if (!files?.length) return;
    setBusy(true);
    try {
      const result = await scanExport(entriesFromFiles(files));
      const [lookups, products] = await Promise.all([
        readLookups(),
        openLocalDatabase(voedingConfig).then(async db => {
          try { return await db.list<Ingredient>('products'); }
          finally { db.close(); }
        })
      ]);
      setLookups(lookups);
      setProducts(products);
      setScan(result);
      setMapping(Object.fromEntries(result.databases.map((database) => {
        const stored = profiles.databases[database.databaseId];
        const fromProfile = stored && MAPPERS.find((mapper) => mapper.target === stored.target)?.id;
        return [database.databaseId, fromProfile ?? suggestMapper(columnsOf(database.csv.content)) ?? ''];
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'De export kon niet worden gelezen.');
    } finally {
      setBusy(false);
    }
  }

  async function dryRun() {
    if (!scan || busy) return;
    setError('');
    setAnalyses(null);
    setBusy(true);
    try {
      if (!Number.isFinite(Date.parse(exportedAt))) throw new Error('Vul een geldige exportdatum in.');
      const context = await readContext();
      setAnalyses(await analyzeExport(scan, exportedAt, mapping, profiles, context, ingredientMappings));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'De droogloop is mislukt.');
    } finally {
      setBusy(false);
    }
  }

  function updateProfiles(next: ImportProfiles) {
    setProfiles(next);
    saveProfiles(next);
    setAnalyses(null);
  }

  function chooseMapper(databaseId: string, mapperId: string, columns: readonly string[]) {
    setMapping({ ...mapping, [databaseId]: mapperId });
    setAnalyses(null);
    const target = MAPPERS.find((mapper) => mapper.id === mapperId)?.target;
    if (target && profiles.databases[databaseId]?.target !== target) {
      updateProfiles({ ...profiles, databases: { ...profiles.databases, [databaseId]: newProfile(target, titleColumn(columns)) } });
    }
  }

  async function importProfiles(file: File | undefined) {
    if (!file || busy) return;
    setError('');
    setBusy(true);
    try {
      if (file.size > 1024 * 1024) throw new Error('Een importprofiel is hooguit 1 MB.');
      const imported = parseProfiles(JSON.parse(await file.text()));
      updateProfiles({ ...profiles, databases: { ...profiles.databases, ...imported.databases } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Dit importprofiel kan niet worden gelezen.');
    } finally {
      setBusy(false);
    }
  }

  function exportProfiles() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'notion-importprofiel.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  function download() {
    if (!scan || !analyses) return;
    const now = new Date();
    downloadText(reportFileName(now), buildReport(scan, analyses, exportedAt, now));
  }

  const coverage = analyses ? summarizeImportCoverage(analyses) : null;

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Beheer"
        title="Notion-import"
        description="Lees een uitgepakte Notion-export in, kies per database een mapping en bekijk in een droogloop wat er zou gebeuren. Alles gebeurt in deze browser, zonder netwerk. De proefimport schrijft geen domeinrecords. Een echte import is nog niet vrijgegeven."
      />
      {error && <ErrorBanner message={error} />}
      {busy && <p role="status">Bezig met verwerken…</p>}

      <Card title="1. Export kiezen">
        <p className="item-subtitle">Pak de ZIP van Notion eerst uit en kies dan de map. Alleen CSV- en Markdown-bestanden worden gelezen; bijlagen worden geteld. Het bestand in Notion en de map blijven ongewijzigd.</p>
        <Field label="Exportmap">
          <input
            type="file"
            multiple
            aria-label="Exportmap"
            disabled={busy}
            onChange={(event) => void choose(event.currentTarget.files)}
            {...{ webkitdirectory: '' }}
          />
        </Field>
        <Field label="Exportdatum" hint="De datum waarop je de export in Notion hebt gemaakt.">
          <input type="date" value={exportedAt} disabled={busy} onChange={(event) => { setExportedAt(event.target.value); setAnalyses(null); }} />
        </Field>
      </Card>

      {scan && (
        <Card title="2. Herkenning">
          <p>
            {scan.totalFiles} bestanden, {scan.databases.length} {scan.databases.length === 1 ? 'database' : 'databases'}, {scan.standalonePages.length} losse {scan.standalonePages.length === 1 ? 'pagina' : 'pagina’s'}.
          </p>
          {scan.nestedZips.length > 0 && <p><StatusPill tone="warning">Geneste ZIP</StatusPill> Pak eerst uit: {scan.nestedZips.join(', ')}</p>}
          {scan.tooLarge.length > 0 && <p><StatusPill tone="warning">Te groot</StatusPill> Niet gelezen: {scan.tooLarge.join(', ')}</p>}
          {scan.missingLinks.length > 0 && (
            <details>
              <summary><StatusPill tone="warning">Ontbreekt in export</StatusPill> {scan.missingLinks.length} {scan.missingLinks.length === 1 ? 'verwijzing' : 'verwijzingen'}</summary>
              <ul>{scan.missingLinks.map((link, index) => <li key={index}>{link.from} → {link.target}</li>)}</ul>
            </details>
          )}
          {scan.databases.length > 0 && (
            <table className="review-table">
              <thead><tr><th scope="col">Database</th><th scope="col">Pagina’s</th><th scope="col">Bijlagen</th><th scope="col">Bron</th></tr></thead>
              <tbody>
                {scan.databases.map((database) => (
                  <tr key={database.databaseId}>
                    <th scope="row">{database.databaseName}</th>
                    <td>{database.pages.length}</td>
                    <td>{database.attachments}</td>
                    <td>{database.usesAllCsv ? '_all.csv' : 'CSV (geen _all.csv)'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {scan && scan.databases.length > 0 && (
        <Card title="3. Mapping">
          <p className="item-subtitle">
            Kies per database waar de rijen heen gaan. Voor Groei en Kennis koppel je daarna zelf welke kolom bij welk veld hoort en welke waarde bij welke status. Die koppeling heet het importprofiel: het blijft op dit apparaat en je kunt het als bestand bewaren bij je inventaris.
          </p>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={exportProfiles} disabled={busy || !Object.keys(profiles.databases).length}>Importprofiel downloaden</Button>
            <Field label="Importprofiel inlezen">
              <input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => void importProfiles(event.currentTarget.files?.[0])} />
            </Field>
          </div>
          <fieldset disabled={busy} className="stack" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            {scan.databases.map((database) => {
              const mapper = MAPPERS.find((candidate) => candidate.id === mapping[database.databaseId]);
              const csv = readColumns(database.csv.content);
              const profile = mapper?.target ? profiles.databases[database.databaseId] : undefined;
              const known = profile ? Object.values(profile.columns) : mapper?.knownColumns ?? [];
              const isRecipe = mapper?.id === RECIPE_MAPPER;
              const selectedIngredients = isRecipe ? ingredientMappings[database.databaseId] ?? [] : [];
              const unknown = csv.columns.filter(column => !known.includes(column) && !selectedIngredients.some(item => item.column === column));
              return (
                <div key={database.databaseId} className="stack">
                  <Field label={`Mapping voor ${database.databaseName}`}>
                    <select
                      value={mapping[database.databaseId] ?? ''}
                      onChange={(event) => chooseMapper(database.databaseId, event.target.value, csv.columns)}
                    >
                      <option value="">Niet importeren</option>
                      {MAPPERS.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.label}</option>)}
                    </select>
                  </Field>
                  {profile && (
                    <ProfileEditor
                      databaseName={database.databaseName}
                      csv={csv}
                      lookups={lookups}
                      profile={profile}
                      onChange={(next) => updateProfiles({ ...profiles, databases: { ...profiles.databases, [database.databaseId]: next } })}
                    />
                  )}
                  {isRecipe && (
                    <RecipeIngredientEditor
                      columns={csv.columns.filter(column => !known.includes(column))}
                      products={products}
                      mappings={selectedIngredients}
                      onChange={next => {
                        setIngredientMappings(current => ({ ...current, [database.databaseId]: next }));
                        setAnalyses(null);
                      }}
                    />
                  )}
                  {mapper && !profile && <p className="item-subtitle">Gebruikt: {csv.columns.filter((column) => known.includes(column)).join(', ') || 'geen'}</p>}
                  <p className="item-subtitle">Zonder mapping (alleen als brontekst bewaard): {unknown.join(', ') || 'geen'}</p>
                </div>
              );
            })}
          </fieldset>
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 15 }}>
            <Button onClick={() => void dryRun()} disabled={busy}>Droogloop uitvoeren</Button>
          </div>
        </Card>
      )}

      {analyses && (
        <Card title="4. Overzicht" action={<Button variant="secondary" onClick={download} disabled={busy}>Download overzicht</Button>}>
          <p><StatusPill tone="good">Droogloop</StatusPill> Er zijn geen domeinrecords geïmporteerd.</p>
          {coverage && <ul aria-label="Totale importdekking">
            <li>{coverage.databases} databases; {coverage.rows} gelezen bronrijen</li>
            <li>{coverage.unmapped} zonder mapper; {coverage.failed} met lees- of mappingfouten</li>
            <li>{coverage.unknownColumns} kolommen zonder mapping; {coverage.attachments} bijlageverwijzingen</li>
            <li>{coverage.conflicts} conflicten; {coverage.review} rijkoppelingen ter controle</li>
          </ul>}
          {analyses.map((analysis) => (
            <section key={analysis.databaseId} className="stack" aria-label={`Overzicht ${analysis.databaseName}`}>
              <h3>{analysis.databaseName}</h3>
              {analysis.error ? <ErrorBanner message={analysis.error} /> : (
                <>
                  {analysis.review.length > 0 && (
                    <div>
                      <strong>Gebruikerscontrole vereist</strong>
                      <ul>{analysis.review.map((row, index) => <li key={index}>{row.title || '(zonder titel)'}: {CONFIDENCE_LABELS[row.confidence]}</li>)}</ul>
                    </div>
                  )}
                  <p>
                    {analysis.rowCount} {analysis.rowCount === 1 ? 'bronrij' : 'bronrijen'}; {analysis.keyKinds.notion_page_id} met Notion-pagina-ID, {analysis.keyKinds.replacement_key} met vervangende sleutel.
                  </p>
                  <ul>
                    {(Object.keys(ROW_STATUS_LABELS) as RowStatus[]).filter((status) => analysis.statuses[status]).map((status) => (
                      <li key={status}>{ROW_STATUS_LABELS[status]}: {analysis.statuses[status]}</li>
                    ))}
                  </ul>
                  {analysis.relations.length > 0 && (
                    <ul aria-label={`Relaties ${analysis.databaseName}`}>
                      {analysis.relations.map((relation) => (
                        <li key={relation.field}>
                          {relation.label}: {relation.fromExport} uit de export, {relation.missing} ontbrekend in de bronexport{relation.viaUnconfirmedMatch ? `, ${relation.viaUnconfirmedMatch} via een nog niet bevestigde rijkoppeling` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                  {analysis.rows.some(row => row.ingredients?.length) && (
                    <details>
                      <summary>Ingrediënten in de droogloop</summary>
                      <ul>{analysis.rows.filter(row => row.ingredients?.length).map((row, index) => (
                        <li key={index}>{row.title || '(zonder titel)'} — {row.ingredients!.join(', ')}</li>
                      ))}</ul>
                    </details>
                  )}
                  {analysis.rows.some(row => row.strengthExercises) && (
                    <details>
                      <summary>Krachttrainingen in de droogloop</summary>
                      {analysis.rows.filter(row => row.strengthExercises).map((row, index) => (
                        <section key={index}>
                          <h4>{row.title || '(zonder titel)'}</h4>
                          <ul>{row.strengthExercises!.map((exercise, block) => (
                            <li key={block}>
                              {exercise.name}
                              <ol>{exercise.sets.map((set, position) => (
                                <li key={position}>
                                  {set.reps === null ? `${set.seconds} s` : `${set.reps} herhalingen`}
                                  {set.weightKg !== null && ` · ${set.weightKg} kg`}
                                </li>
                              ))}</ol>
                            </li>
                          ))}</ul>
                        </section>
                      ))}
                    </details>
                  )}
                  {(['overgeslagen', 'conflict', 'fout', 'nieuwe_kandidaat'] as const).map(status => {
                    const rows = analysis.rows.filter(row => row.status === status);
                    if (!rows.length) return null;
                    const label = status === 'overgeslagen' ? 'Overgeslagen rijen' : ROW_STATUS_LABELS[status];
                    return (
                      <details key={status}>
                        <summary>{label} ({rows.length})</summary>
                        <ul>{rows.map((row, index) => <li key={index}>{row.title || '(zonder titel)'}: {row.reason}</li>)}</ul>
                      </details>
                    );
                  })}
                  {analysis.coverage.withoutRow.length > 0 && <p>Pagina’s zonder rij (niet geïmporteerd): {analysis.coverage.withoutRow.length}</p>}
                </>
              )}
            </section>
          ))}
        </Card>
      )}

      <ManualPreviewCard />

      <Card title="5. Importeren">
        <p className="item-subtitle">
          Een echte import maakt eerst automatisch een back-up, schrijft daarna en controleert alles na. Uitvoering blijft geblokkeerd totdat de inventaris, proefimport, herstelcontrole en expliciete toestemming zijn afgerond (ADR 0025 en 0031).
        </p>
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <Button disabled>Importeren (nog niet vrijgegeven)</Button>
        </div>
      </Card>
    </div>
  );
}
