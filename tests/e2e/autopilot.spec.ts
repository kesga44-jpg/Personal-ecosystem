import { expect, test } from '@playwright/test';

test('AUT: review shortcuts preserve reflection text', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/groei/evaluaties');
  await page.getByLabel('Wat ging goed?').fill('Synthetische reflectie');
  await page.getByRole('button', { name: 'Vorige maand selecteren' }).click();
  await expect(page.getByLabel('Periode', { exact: true })).toHaveValue('maand');
  await expect(page.getByLabel('Begint op')).toHaveValue(/\d{4}-\d{2}-01/);
  await page.getByRole('button', { name: 'Vorige week selecteren' }).click();
  await expect(page.getByLabel('Periode', { exact: true })).toHaveValue('week');
  await expect(page.getByLabel('Wat ging goed?')).toHaveValue('Synthetische reflectie');
});

test('AUT: reminder bulk preferences persist after reload', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await page.getByRole('button', { name: 'Herinneringen instellen', exact: true }).click();
  await page.getByRole('button', { name: 'Alle herinneringen uit' }).click();
  await expect(page.getByText('0 van 7 herinneringssoorten ingeschakeld.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Herinneringen instellen', exact: true }).click();
  await expect(page.getByText('0 van 7 herinneringssoorten ingeschakeld.')).toBeVisible();
  await page.getByRole('button', { name: 'Alle herinneringen aan' }).click();
  await expect(page.getByText('7 van 7 herinneringssoorten ingeschakeld.')).toBeVisible();
});
