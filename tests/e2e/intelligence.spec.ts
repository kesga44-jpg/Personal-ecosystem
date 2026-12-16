import { test, expect } from '@playwright/test';

test('daily briefing explains its source without invented attention points', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await expect(page.locator('.pe-life')).toContainText('Geen extra signalen uit doelen of trainingstijd.');
  await expect(page.locator('#dashboard-widget-today')).toBeHidden();
  await page.getByText('Widgets en statistieken', { exact: true }).click();
  await expect(page.locator('#dashboard-widget-today')).toContainText('Vandaag nog geen activiteit in Sport vastgelegd');
});

test('nutrition coverage distinguishes missing registrations', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/voeding/trends');
  await expect(page.getByRole('heading', { name: 'Registratieoverzicht' })).toBeVisible();
  await expect(page.getByText('0 van 7 dagen met minstens één voedingsregistratie (0%).')).toBeVisible();
  await page.getByLabel('Periode', { exact: true }).selectOption('14');
  await expect(page.getByText('14 dagen zonder registratie.', { exact: true })).toBeVisible();
});

test('knowledge coverage does not divide by zero', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/kennis/toepassen');
  await expect(page.getByText('Nog geen inzichten geregistreerd om toepassingsvoortgang te berekenen.')).toBeVisible();
});
