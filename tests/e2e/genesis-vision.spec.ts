import { expect, test } from '@playwright/test';

test('GEN-07: Vision Board is bereikbaar zonder voorbeeldgegevens', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/groei/');
  await page.getByRole('link', { name: '◎ Vision Board', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vision Board', exact: true })).toBeVisible();
  await expect(page.getByText('Nog geen actieve doelen', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Alle doelen bekijken' }).click();
  await expect(page.getByRole('heading', { name: 'Doelen', exact: true })).toBeVisible();
});
