import { expect, test } from '@playwright/test';

test('GEN-09: cashflow toont lege perioden zonder fictieve bedragen', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/financien/');
  await page.getByRole('link', { name: '↗ Cashflow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cashflow', exact: true })).toBeVisible();
  await expect(page.getByText('Geen werkelijke transacties', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Vorige maand' }).click();
  await expect(page.getByText('Geen werkelijke transacties', { exact: true })).toBeVisible();
});

test('Financiën verdeelt gekwalificeerd inkomen in centen en houdt de prognose apart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const base = 'http://127.0.0.1:4177/financien';
  for (const [amount, kind, classification] of [
    ['3000', 'actual', 'netto'],
    ['800', 'planned', 'netto'],
    ['500', 'actual', 'terugbetaling']
  ]) {
    await page.goto(`${base}/transacties?nieuw=1&soort=inkomen`);
    await page.getByLabel('Bedrag (€)').fill(amount!);
    await page.getByLabel('Gepland of werkelijk').selectOption(kind!);
    await page.getByLabel('Inkomensverdeling').selectOption(classification!);
    await page.getByRole('button', { name: 'Transactie opslaan' }).click();
    await expect(page.getByLabel('Bedrag (€)')).toHaveCount(0);
  }
  await page.goto(base);
  const card = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Automatische inkomensverdeling' }) });
  await expect(card).toContainText('2.250');
  await expect(card).toContainText('750');
  await card.getByText('Verwacht inkomen deze maand', { exact: false }).click();
  await expect(card.getByText('€ 600,00')).toBeVisible();
  await expect(card.getByText('€ 200,00')).toBeVisible();
});
