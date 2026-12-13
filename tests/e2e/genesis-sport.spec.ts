import { expect, test } from '@playwright/test';

test('GEN-11: weekhistorie toont lege weken en periodekeuze', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/sport/');
  await page.getByRole('link', { name: 'Weekhistorie', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Weekhistorie', exact: true })).toBeVisible();
  await expect(page.getByText('Geen geregistreerde trainingen', { exact: true })).toHaveCount(4);
  await page.getByLabel('Periode', { exact: true }).selectOption('12');
  await expect(page.getByText('Geen geregistreerde trainingen', { exact: true })).toHaveCount(12);
});
