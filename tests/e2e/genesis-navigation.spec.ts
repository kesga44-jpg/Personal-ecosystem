import { expect, test } from '@playwright/test';

test('GEN-05: alle mobiele hoofdbestemmingen blijven bereikbaar op 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('http://127.0.0.1:4177/groei/');
  const nav = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
  await expect(nav).toBeVisible();
  const links = nav.getByRole('link');
  await expect(links).toHaveCount(5);
  for (const link of await links.all()) {
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await links.last().click();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(links.last()).toHaveAttribute('aria-current', 'page');
});
