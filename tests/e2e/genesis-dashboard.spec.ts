import { expect, test } from '@playwright/test';

test('GEN-06: dashboard snelnavigatie volgt zichtbare widgets', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await page.getByText('Widgets en statistieken', { exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Dashboard snelnavigatie' });
  const index = page.locator('.dashboard-index');
  await expect(index).not.toHaveAttribute('open', '');
  await index.locator('summary').click();
  await nav.getByRole('button', { name: 'Registraties vandaag', exact: true }).click();
  await expect(page.locator('#dashboard-widget-today')).toBeFocused();
  await page.getByRole('button', { name: 'Widgets aanpassen' }).click();
  const today = page.locator('.widget').filter({ has: page.locator('#dashboard-widget-today') });
  await today.getByRole('button', { name: 'Verbergen', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar', exact: true }).click();
  const panel = page.locator('.pe-dashboard-details');
  if ((await panel.getAttribute('open')) === null) await panel.locator(':scope > summary').click();
  if ((await index.getAttribute('open')) === null) await index.locator('summary').click();
  await expect(nav.getByRole('button', { name: 'Registraties vandaag', exact: true })).toHaveCount(0);
  await expect(page.locator('#dashboard-widget-today')).toHaveCount(0);
});
