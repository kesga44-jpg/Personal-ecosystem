import { expect, test } from '@playwright/test';

test('GEN-15: dagboekarchief heeft een eigen maandfilter', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/lichaam/dagboek/archief');
  await expect(page.getByRole('heading', { name: 'Archief', exact: true })).toBeVisible();
  await expect(page.getByLabel('Maand', { exact: true })).toHaveValue('');
  await expect(page.getByText('Nog geen notities', { exact: true })).toBeVisible();
  await page.goto('http://127.0.0.1:4177/lichaam/');
  await expect(page.getByText('Nog niets ingevuld', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Maand', { exact: true })).toHaveCount(0);
});
