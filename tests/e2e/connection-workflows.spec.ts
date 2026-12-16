import { expect, test } from '@playwright/test';

test('CON-07: daily dashboard links to Growth and meal planning', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  const today = page.locator('.pe-life section').filter({ has: page.getByRole('heading', { name: 'Vandaag', exact: true }) });
  await expect(today.getByRole('link', { name: 'Bekijk acties' })).toHaveAttribute('href', '/groei/acties');
  await expect(today.getByRole('link', { name: 'Maaltijdplanning' })).toHaveAttribute('href', '/voeding/planning');
  await today.getByRole('link', { name: 'Bekijk acties' }).click();
  await expect(page).toHaveURL(/\/groei\/acties/);
});

test('CON-08: reviewed week opens evaluation with selected date', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await page.getByText('Widgets en statistieken', { exact: true }).click();
  const link = page.locator('#dashboard-widget-review').getByRole('link', { name: 'Week evalueren in Groei' });
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  const date = new URL(href!, 'http://127.0.0.1:4177').searchParams.get('week');
  await link.click();
  await expect(page.getByLabel('Begint op')).toHaveValue(date!);
});
