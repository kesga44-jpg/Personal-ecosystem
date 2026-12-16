import { expect, test } from '@playwright/test';

const origin = 'http://127.0.0.1:4177';

test('Vastleggen stelt lokaal een categorie voor en de inbox kan het item verwerken', async ({ page }) => {
  await page.goto(origin);
  await page.getByRole('button', { name: '＋ Vastleggen' }).click();
  await page.getByLabel('Idee of actie').fill('Recept: maaltijd voor dinsdag');
  await page.getByRole('button', { name: 'Suggestie gebruiken · recept' }).click();
  await page.getByRole('button', { name: 'Als actie bewaren' }).click();
  await expect(page.getByRole('link', { name: 'Actie openen' })).toBeVisible();

  await page.goto(`${origin}/groei/acties?filter=inbox`);
  await expect(page.getByLabel('Categorie van Recept: maaltijd voor dinsdag')).toHaveValue('recept');
  const item = page.locator('.list-item').filter({ hasText: 'Recept: maaltijd voor dinsdag' });
  await expect(item.getByRole('link', { name: 'Recept toevoegen' })).toHaveAttribute('href', '/voeding/recepten/nieuw');
  await item.getByRole('button', { name: 'Verwerkt', exact: true }).click();
  await expect(item).toHaveCount(0);
});

test('Sport opent maaltijdplanning op de datum van een geplande training', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
  await page.goto(`${origin}/sport/planning`);
  await page.getByLabel('Naam', { exact: true }).fill('Duurtraining');
  await page.getByRole('button', { name: 'Inplannen' }).click();
  await page.getByRole('link', { name: 'Maaltijden plannen', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/voeding/planning?dag=2026-12-16`);
  await page.getByRole('button', { name: 'Plan maken vanaf deze dag' }).click();
  await expect(page.getByLabel('Van', { exact: true })).toHaveValue('2026-12-16');
});
