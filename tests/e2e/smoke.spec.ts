import { expect, test } from '@playwright/test';

test('page has the portfolio title', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('Erol Çelik · Portfolio');
});
