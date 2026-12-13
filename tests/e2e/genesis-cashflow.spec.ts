import { expect, test } from '@playwright/test';

test('GEN-09: cashflow toont lege perioden zonder fictieve bedragen', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/financien/');
  await page.getByRole('link', { name: '↗ Cashflow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cashflow', exact: true })).toBeVisible();
  await expect(page.getByText('Geen werkelijke transacties', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Vorige maand' }).click();
  await expect(page.getByText('Geen werkelijke transacties', { exact: true })).toBeVisible();
});
