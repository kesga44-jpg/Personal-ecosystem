import { expect, test } from '@playwright/test';

test('MAS: cross-module navigation uses the destination manifest', async ({ page }) => {
  await page.goto('http://127.0.0.1:4177/');
  await page.locator('a[href="/groei/"]').first().click();
  await expect(page).toHaveURL(/\/groei\//);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifests/groei.webmanifest');
  await page.goBack();
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifests/personal-ecosystem.webmanifest');
});
