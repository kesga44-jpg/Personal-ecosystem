import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const base = 'http://127.0.0.1:4177';

// Startscherm en hoofdbestemmingen van elke zelfstandige app (ontwerp § 6).
const screens = [
  '/', '/groei/', '/kennis/', '/financien/', '/voeding/', '/sport/', '/kracht/', '/duur/', '/quest/', '/lichaam/',
  '/groei/doelen', '/kennis/bibliotheek', '/financien/transacties', '/voeding/recepten', '/sport/activiteiten',
  '/kracht/schemas', '/duur/analyse', '/quest/beloningen', '/lichaam/dagboek', '/back-up'
];

for (const path of screens) {
  for (const [name, width, height] of [['mobiel', 375, 812], ['tablet', 768, 1024], ['desktop', 1280, 900]] as const) {
    test(`kwaliteit ${path} (${name}): geen horizontaal scrollen en geen paginafouten`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize({ width, height });
      await page.goto(`${base}${path}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const overflow = await page.evaluate(() => ({
        width: window.innerWidth,
        scroll: document.documentElement.scrollWidth,
        elements: [...document.querySelectorAll('main *')]
          .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
          .map((element) => `${element.tagName}.${element.className}`)
          .slice(0, 5)
      }));
      expect(overflow.scroll, JSON.stringify(overflow)).toBeLessThanOrEqual(overflow.width);
      expect(errors).toEqual([]);
    });
  }

  test(`toegankelijkheid ${path}: geen ernstige axe-overtredingen`, async ({ page }) => {
    await page.goto(`${base}${path}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = result.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes.length}× ${violation.nodes[0]?.target.join(' ')}`);
    expect(serious).toEqual([]);
  });
}
