import { test, expect } from '@playwright/test';

test('keyboard users can skip shared navigation', async ({ page }) => {
  await page.goto('http://localhost:4177/groei/');
  const skip = page.getByRole('link', { name: 'Direct naar inhoud' });
  await skip.focus();
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main-content')).toBeFocused();
});
