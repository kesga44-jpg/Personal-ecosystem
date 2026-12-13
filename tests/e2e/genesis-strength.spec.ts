import { expect, test } from '@playwright/test';

test('GEN-12: voortgang zonder trainingen toont geen fictief volume', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/kracht/voortgang');
  await expect(page.getByRole('heading', { name: 'Voortgang', exact: true })).toBeVisible();
  await expect(page.getByText('Nog geen gegevens', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Volumeperiode')).toHaveCount(0);
});
