import { expect, test } from '@playwright/test';

test('EXPERIENCE: widget search includes hidden widgets and preserves order', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('http://127.0.0.1:4177/');
  await page.getByRole('button', { name: 'Widgets aanpassen' }).click();
  const search = page.getByLabel('Widget zoeken', { exact: true });
  await search.fill('Dagelijkse inspiratie');
  const widget = page.locator('.widget').filter({ has: page.locator('#dashboard-widget-inspiration') });
  await expect(page.locator('.widget')).toHaveCount(1);
  await expect(widget.getByRole('button', { name: 'Dagelijkse inspiratie omhoog' })).toBeDisabled();
  await widget.getByRole('button', { name: 'Verbergen', exact: true }).click();
  await expect(widget.getByRole('button', { name: 'Tonen', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zoekterm wissen' }).click();
  await expect(page.locator('.widget')).toHaveCount(19);
  await page.getByRole('button', { name: 'Klaar', exact: true }).click();
  await expect(page.locator('#dashboard-widget-inspiration')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#dashboard-widget-inspiration')).toHaveCount(0);
});
