import { expect, test } from '@playwright/test';

test('GEN-10: voedingstrends onderscheiden ontbrekende registraties', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/voeding/');
  await page.getByRole('link', { name: 'Voedingstrends', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Voedingstrends', exact: true })).toBeVisible();
  await expect(page.getByText('Geen registraties in deze periode', { exact: true })).toBeVisible();
  await page.getByLabel('Periode', { exact: true }).selectOption('30');
  await expect(page.getByText('Geen registraties in deze periode', { exact: true })).toBeVisible();
});
