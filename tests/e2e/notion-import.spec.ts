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
  await expect(page.getByRole('button', { name: 'Importeren (na P-6)' })).toBeDisabled();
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
  await expect(overview).toContainText('Er is niets geschreven.');
  await expect(overview.getByRole('region', { name: 'Overzicht Recepten' })).toContainText('1 bronrij; 1 met Notion-pagina-ID');
  await expect(overview.getByRole('region', { name: 'Overzicht Doelen' })).toContainText('Overgeslagen: 1');

  const [download] = await Promise.all([page.waitForEvent('download'), overview.getByRole('button', { name: 'Download overzicht' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^notion-import-droogloop-\d{4}-\d{2}-\d{2}\.md$/u);
  const report = await readFile((await download.path())!, 'utf8');
  expect(report).toContain('Voorbeeldpap');
  expect(report).not.toContain('12,34');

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
