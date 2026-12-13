import { test, expect } from '@playwright/test';

for (const [width, padding] of [[375, '16px'], [1280, '24px']] as const) {
  test(`shared card spacing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://localhost:4177/groei/');
    await expect(page.locator('.card').first()).toHaveCSS('padding-top', padding);
  });
}
