import { expect, test } from '@playwright/test';

test('GEN-13: analysefilters zijn beschikbaar zonder trainingen', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/duur/analyse');
  await expect(page.getByRole('heading', { name: 'Analyse', exact: true })).toBeVisible();
  await page.getByLabel('Sportfilter').selectOption('hardlopen');
  await page.getByLabel('Analyseperiode').selectOption('4');
  await expect(page.getByLabel('Sportfilter')).toHaveValue('hardlopen');
  await expect(page.getByLabel('Analyseperiode')).toHaveValue('4');
  await expect(page.getByText('Nog niets te analyseren', { exact: true })).toBeVisible();
});
