import { expect, test } from '@playwright/test';

test('GEN-08: kennis toepassen is bereikbaar en filterbaar', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/kennis/');
  await page.getByRole('link', { name: '◎ Kennis toepassen', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kennis toepassen', exact: true })).toBeVisible();
  await page.getByLabel('Toepassingsstatus').selectOption('open');
  await expect(page.getByText('Geen inzichten in deze selectie', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Inzichten beheren' }).click();
  await expect(page.getByRole('heading', { name: 'Inzichten', exact: true })).toBeVisible();
});
