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

  // The already-open tool must process the same local export again without network access.
  const baseline = await overview.getByRole('region', { name: 'Overzicht Recepten' }).innerText();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  await expect.poll(() => overview.getByRole('region', { name: 'Overzicht Recepten' }).innerText()).toBe(baseline);
  await page.context().setOffline(false);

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
  const child = '55555555555555555555555555555555';
  const relation = `Fitter worden (Doelen/Fitter%20worden%20${P}.md)`;
  const folder = testInfo.outputPath('Notion-groei');
  const exportFiles: Record<string, string> = {
    [`Doelen ${G}_all.csv`]: `Doel,Fase,Hoofd\nFitter worden,Loopt,\nEerste 5 km,Loopt,"${relation}"\nVolgende loop,Loopt,"${relation}"\n`,
    [`Doelen/Fitter worden ${P}.md`]: '# Fitter worden\n\nFase: Loopt\n',
    [`Doelen/Eerste 5 km ${child}.md`]: `# Eerste 5 km\n\nFase: Loopt\nHoofd: ${relation}\n`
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
  await expect(overview).toContainText('Overgeslagen: 1');
  await expect(overview.getByRole('list', { name: 'Relaties Doelen' })).toContainText('Hoofddoel: 1 uit de export, 1 ontbrekend in de bronexport');
  await overview.getByText('Overgeslagen rijen (1)').click();
  await expect(overview).toContainText('Volgende loop: Hoofddoel');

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

test('Notion-import: receptkolom koppelen aan een bestaand voedingsproduct', async ({ page }, testInfo) => {
  const folder = testInfo.outputPath('Notion-ingredienten');
  await mkdir(join(folder, 'Recepten'), { recursive: true });
  await writeFile(join(folder, `Recepten ${DB}_all.csv`), 'Naam,Porties,Hoeveelheid\nVoorbeeldpap,2,"12,5"\n');
  await writeFile(join(folder, 'Recepten', `Voorbeeldpap ${P1}.md`),
    '# Voorbeeldpap\n\nPorties: 2\nHoeveelheid: 12,5\n\n## Bereiding\n\n1. Mengen.\n');

  await page.goto(`${base}/back-up/notion-import`);
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await expect(page.getByLabel('Mapping voor Recepten')).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('personal-ecosystem-voeding');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('products', 'readwrite');
      transaction.objectStore('products').add({
        id: 'existing', name: 'Testproduct', brand: '', barcode: null,
        per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
        servingGrams: null, source: 'eigen', updatedAt: '2026-11-30T12:00:00Z'
      });
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
    };
  }));
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await page.getByText('Ingrediëntkolommen koppelen').click();
  await expect(page.getByLabel('Product voor Hoeveelheid')).toBeDisabled();
  await page.getByLabel('Eenheid voor Hoeveelheid').selectOption('ml');
  await page.getByLabel('Product voor Hoeveelheid').selectOption({ label: 'Testproduct' });
  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  const overview = page.getByRole('region', { name: 'Overzicht Recepten' });
  await expect(overview).toContainText('Nieuw: 1');
  await overview.getByText('Ingrediënten in de droogloop').click();
  await expect(overview.getByText('Voorbeeldpap — 12.5 ml Testproduct')).toBeVisible();
});

test('Notion-import: Money Manual toont lokale verschillen en behoudt de bestaande sectie', async ({ page }) => {
  await page.goto(`${base}/back-up/notion-import`);
  const section = page.locator('section.card', { has: page.getByRole('heading', { name: 'Money Manual vergelijken' }) });
  await section.getByLabel('Markdown-bestand').setInputFiles({
    name: 'notion-manual.md', mimeType: 'text/markdown', buffer: Buffer.from('Nieuwe voorbeeldregel')
  });
  await section.getByLabel('Sectie in Financiën').selectOption('strategie');
  await section.getByRole('button', { name: 'Sectie vergelijken' }).click();
  await expect(section.getByRole('status')).toHaveText('Nieuwe tekst voor een lege sectie.');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('personal-ecosystem-financien');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('manual', 'readwrite');
      transaction.objectStore('manual').add({ id: 'strategie', text: 'Bestaande voorbeeldregel', updatedAt: '2026-11-30T12:00:00Z' });
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
    };
  }));
  await section.getByRole('button', { name: 'Sectie vergelijken' }).click();
  await expect(section.getByRole('status')).toHaveText('De brontekst verschilt van de bestaande sectie.');
  await section.getByText('Bestaande sectie bekijken').click();
  await section.getByText('Brontekst bekijken').click();
  await expect(section.getByText('Bestaande voorbeeldregel')).toBeVisible();
  await expect(section.getByText('Nieuwe voorbeeldregel')).toBeVisible();
});

test('Notion-import: gekoppelde Kracht-sets behouden hun volgorde en waarden', async ({ page }, testInfo) => {
  const folder = testInfo.outputPath('gekoppelde-kracht-sets');
  const secondId = '9'.repeat(32);
  const workoutId = '8'.repeat(32);
  const links = `Tweede (https://www.notion.so/Tweede-${secondId}), Eerste (https://www.notion.so/Eerste-${P1})`;
  const exportFiles: Record<string, string> = {
    [`Training ${DB}_all.csv`]: `Naam,Datum,Sets\nProeftraining,2026-11-30,"${links}"\n`,
    [`Training/Proeftraining ${workoutId}.md`]: `# Proeftraining\n\nDatum: 2026-11-30\nSets: ${links}\n`,
    [`Setregels ${DB2}_all.csv`]: 'Naam,Oefening,Herhalingen,Gewicht\nEerste,Kniebuiging,8,30\nTweede,Kniebuiging,10,32.5\n',
    [`Setregels/Eerste ${P1}.md`]: '# Eerste\n\nOefening: Kniebuiging\nHerhalingen: 8\nGewicht: 30\n',
    [`Setregels/Tweede ${secondId}.md`]: '# Tweede\n\nOefening: Kniebuiging\nHerhalingen: 10\nGewicht: 32.5\n'
  };
  for (const [path, content] of Object.entries(exportFiles)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), content);
  }

  await page.goto(`${base}/back-up/notion-import`);
  await page.getByLabel('Exportmap').setInputFiles(folder);
  await page.getByLabel('Mapping voor Training').selectOption({ label: 'Krachttrainingen met gekoppelde sets → Kracht' });
  const workout = page.getByRole('group', { name: 'Velden voor Training' });
  await workout.getByLabel('Datum (verplicht)').selectOption('Datum');
  await workout.getByLabel('Gekoppelde sets (verplicht)').selectOption('Sets');

  await page.getByLabel('Mapping voor Setregels').selectOption({ label: 'Losse sets voor gekoppelde trainingen → Kracht' });
  const sets = page.getByRole('group', { name: 'Velden voor Setregels' });
  await sets.getByRole('combobox', { name: /^Oefening uit Kracht kiezen Per waarde/ }).selectOption('Oefening');
  await sets.getByRole('combobox', { name: 'Oefening uit Kracht kiezen: Kniebuiging', exact: true }).selectOption({ label: 'Squat' });
  await sets.getByRole('combobox', { name: 'Herhalingen', exact: true }).selectOption('Herhalingen');
  await sets.getByRole('combobox', { name: /^Gewicht .* Getal/ }).selectOption('Gewicht');

  await page.getByRole('button', { name: 'Droogloop uitvoeren' }).click();
  const proposed = page.getByRole('region', { name: 'Overzicht Training' });
  await expect(proposed).toContainText('Nieuw: 1');
  await expect(page.getByRole('region', { name: 'Overzicht Setregels' })).toContainText('Opgenomen in een training: 2');
  await proposed.getByText('Krachttrainingen in de droogloop').click();
  await expect(proposed.locator('ol > li')).toHaveText(['10 herhalingen · 32.5 kg', '8 herhalingen · 30 kg']);
  await expect(page.getByRole('button', { name: 'Importeren (nog niet vrijgegeven)' })).toBeDisabled();
});
