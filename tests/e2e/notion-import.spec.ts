import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';

const base = 'http://127.0.0.1:4177';

// Synthetic example export only; no real Notion data.
const DB = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const DB2 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const P1 = '11111111111111111111111111111111';
const files: Record<string, string> = {
  [`Recepten ${DB}_all.csv`]: 'Naam,Porties,Categorie,Tags,Bedrag\nVoorbeeldpap,2,ontbijt,snel,"€ 12,34"\n',
  [`Recepten/Voorbeeldpap ${P1}.md`]: '# Voorbeeldpap\n\nPorties: 2\nCategorie: ontbijt\nTags: snel\nBedrag: € 12,34\n\n## Ingrediënten\n\n- 100 g Havermout\n\n## Bereiding\n\n1. Koken.\n',
  [`Doelen ${DB2}_all.csv`]: 'Doel,Status\nFit worden,Actief\n',
  'Part-2.zip': 'geen echte zip'
};

test('Notion-import: herkenning, mapping en droogloop schrijven niets', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const folder = testInfo.outputPath('Notion-export');
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), content);
  }

  await page.goto(`${base}/back-up/notion-import`);
  await expect(page.getByRole('heading', { level: 1, name: 'Notion-import' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importeren (nog niet vrijgegeven)' })).toBeDisabled();
  await page.getByLabel('Exportmap').setInputFiles(folder);

  const recognition = page.locator('section.card', { has: page.getByRole('heading', { name: '2. Herkenning' }) });
  await expect(recognition).toContainText('2 databases');
  await expect(recognition).toContainText('Part-2.zip');
  await expect(recognition.getByRole('rowheader', { name: 'Recepten' })).toBeVisible();
  await expect(recognition.getByRole('rowheader', { name: 'Doelen' })).toBeVisible();

  await expect(page.getByLabel('Mapping voor Recepten')).toHaveValue('notion-voeding-recipes@1');
  await expect(page.getByLabel('Mapping voor Doelen')).toHaveValue('');
  await expect(page.getByText('Zonder mapping (alleen als brontekst bewaard): Bedrag')).toBeVisible();

  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  const overview = page.locator('section.card', { has: page.getByRole('heading', { name: '4. Overzicht' }) });
  await expect(overview).toContainText('Er zijn geen domeinrecords geïmporteerd.');
  await expect(overview.getByRole('region', { name: 'Overzicht Recepten' })).toContainText('1 bronrij; 1 met Notion-pagina-ID');
  await expect(overview.getByRole('region', { name: 'Overzicht Doelen' })).toContainText('Overgeslagen: 1');

  const [download] = await Promise.all([page.waitForEvent('download'), overview.getByRole('button', { name: 'Download overzicht' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^notion-import-droogloop-\d{4}-\d{2}-\d{2}\.md$/u);
  const report = await readFile((await download.path())!, 'utf8');
  expect(report).toContain('Voorbeeldpap');
  expect(report).not.toContain('12,34');

  // Changing the export date invalidates the previous report.
  await page.getByLabel('Exportdatum').fill('2026-01-01');
  await expect(overview).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Importeren (nog niet vrijgegeven)' })).toBeDisabled();
  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  await expect(overview).toBeVisible();

  // Nothing was written: the Voeding database has no recipes.
  const recipes = await page.evaluate(() => new Promise<number>((resolve, reject) => {
    const request = indexedDB.open('personal-ecosystem-voeding');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('recipes')) { database.close(); resolve(0); return; }
      const count = database.transaction('recipes').objectStore('recipes').count();
      count.onsuccess = () => { database.close(); resolve(count.result); };
      count.onerror = () => reject(count.error);
    };
  }));
  expect(recipes).toBe(0);
  expect(errors).toEqual([]);
});

test('Notion-import: Groei-doelen koppelen met een eigen profiel, droogloop met relaties', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const G = 'cccccccccccccccccccccccccccccccc';
  const P = '44444444444444444444444444444444';
  const folder = testInfo.outputPath('Notion-groei');
  const exportFiles: Record<string, string> = {
    [`Doelen ${G}_all.csv`]: `Doel,Fase,Hoofd\nFitter worden,Loopt,\nEerste 5 km,Loopt,"Fitter worden (Doelen/Fitter%20worden%20${P}.md)"\n`,
    [`Doelen/Fitter worden ${P}.md`]: '# Fitter worden\n\nFase: Loopt\n'
  };
  for (const [path, content] of Object.entries(exportFiles)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), content);
  }

  await page.goto(`${base}/back-up/notion-import`);
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await page.getByLabel('Mapping voor Doelen').selectOption({ label: 'Doelen → Groei' });
  const fields = page.getByRole('group', { name: 'Velden voor Doelen' });
  await expect(fields.getByRole('combobox', { name: 'Titel (verplicht)' })).toHaveValue('Doel');
  await fields.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Fase');
  await fields.getByRole('combobox', { name: 'Status: Loopt' }).selectOption('actief');
  await fields.getByRole('combobox', { name: /^Hoofddoel/ }).selectOption('Hoofd');
  await expect(page.getByText('Zonder mapping (alleen als brontekst bewaard): geen')).toBeVisible();

  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  const overview = page.getByRole('region', { name: 'Overzicht Doelen' });
  await expect(overview).toContainText('Nieuw: 2');
  // The second row has no page of its own (replacement key), so its relation cannot be laid (ADR 0025 § 5).
  await expect(overview.getByRole('list', { name: 'Relaties Doelen' })).toContainText('Hoofddoel: 0 uit de export, 1 ontbrekend in de bronexport');

  // The profile stays on this device; after reloading, the same choice is preset.
  await page.reload();
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await expect(page.getByLabel('Mapping voor Doelen')).toHaveValue('notion-groei-goals@1');
  await expect(page.getByRole('group', { name: 'Velden voor Doelen' }).getByRole('combobox', { name: 'Status: Loopt' })).toHaveValue('actief');
  expect(errors).toEqual([]);
});

test('Notion-import: een workout-database naar Kracht, met de oefening gekoppeld aan een bestaande oefening', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const W = 'dddddddddddddddddddddddddddddddd';
  const folder = testInfo.outputPath('Notion-workout');
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, `Workouts ${W}_all.csv`), 'Naam,Dag,Oefening,Sets,Herh,Kg\nBenen,2026/11/10,Kniebuiging,3,8,60.5\nRug,2026/11/11,Iets anders,3,8,40\n');

  await page.goto(`${base}/back-up/notion-import`);
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await page.getByLabel('Mapping voor Workouts').selectOption({ label: 'Krachttrainingen → Kracht' });
  const fields = page.getByRole('group', { name: 'Velden voor Workouts' });
  await expect(fields.getByRole('combobox', { name: 'Naam (verplicht)' })).toHaveValue('Naam');
  await fields.getByRole('combobox', { name: 'Datum (verplicht)' }).selectOption('Dag');
  await fields.getByRole('combobox', { name: /^Oefening \(verplicht\)/ }).selectOption('Oefening');
  await fields.getByRole('combobox', { name: 'Oefening: Kniebuiging' }).selectOption({ label: 'Squat' });
  await fields.getByRole('combobox', { name: 'Aantal sets (1–30)' }).selectOption('Sets');
  await fields.getByRole('combobox', { name: 'Herhalingen per set' }).selectOption('Herh');
  await fields.getByRole('combobox', { name: /^Gewicht per set/ }).selectOption('Kg');

  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  const overview = page.getByRole('region', { name: 'Overzicht Workouts' });
  await expect(overview).toContainText('Nieuw: 1');
  await expect(overview).toContainText('Overgeslagen: 1');
  await overview.getByText(/Overgeslagen rijen/).click();
  await expect(overview).toContainText('Rug: Oefening: waarde niet gekoppeld niet leesbaar.');

  // Nothing was written: Kracht has no sessions.
  const sessions = await page.evaluate(() => new Promise<number>((resolve, reject) => {
    const request = indexedDB.open('personal-ecosystem-kracht');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('sessions')) { database.close(); resolve(0); return; }
      const count = database.transaction('sessions').objectStore('sessions').count();
      count.onsuccess = () => { database.close(); resolve(count.result); };
      count.onerror = () => reject(count.error);
    };
  }));
  expect(sessions).toBe(0);
  expect(errors).toEqual([]);
});
