import { expect, test } from '@playwright/test';

test('focus mode preserves hidden widgets and offers recovery', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await page.getByRole('button', { name: 'Widgets aanpassen' }).click();
  for (const id of ['today', 'groei', 'inspiration', 'apps']) {
    const widget = page.locator('.widget').filter({ has: page.locator(`#dashboard-widget-${id}`) });
    await widget.getByRole('button', { name: 'Verbergen', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Klaar', exact: true }).click();
  await page.getByRole('button', { name: 'Focusweergave', exact: true }).click();
  await expect(page.getByText('Geen focuswidgets zichtbaar in je huidige indeling.')).toBeVisible();
  await page.getByRole('button', { name: 'Terug naar alle widgets' }).click();
  await expect(page.locator('#dashboard-widget-sport-week')).toBeVisible();
  for (const id of ['today', 'groei', 'inspiration', 'apps']) {
    await expect(page.locator(`#dashboard-widget-${id}`)).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator('#dashboard-widget-today')).toHaveCount(0);
  await expect(page.locator('#dashboard-widget-sport-week')).toBeVisible();
});
