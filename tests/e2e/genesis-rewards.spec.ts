import { expect, test } from '@playwright/test';

test('GEN-14: beloning toont resterende punten en blijft niet inwisselbaar', async ({ page }) => {
  await page.goto('http://127.0.0.1:4175/beloningen');
  await page.getByLabel('Beloning', { exact: true }).fill('Nieuw boek');
  await page.getByLabel('Prijs in punten').fill('50');
  await page.getByRole('button', { name: 'Beloning opslaan' }).click();
  await expect(page.getByText('Nog 50 punten nodig', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Punten voor Nieuw boek' })).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByRole('button', { name: 'Wissel in', exact: true })).toBeDisabled();
});
