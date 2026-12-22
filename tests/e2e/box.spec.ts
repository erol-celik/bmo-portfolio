import { expect, test } from '@playwright/test';

// The crate under the radio holds the tapes marked `boxed`, so the rug never gets crowded.
test.describe('tape crate', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
  });

  test('lists the tapes that are not on the rug and plays the picked one', async ({ page }) => {
    const resting = page.locator('[data-place="tape:plaka"] .tape-body');
    await expect(resting).toBeHidden();
    await page.locator('#drawer-tapes').click();
    await page.locator('.crate-tapes [data-tape="plaka"]').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    expect(new URL(page.url()).searchParams.get('tape')).toBe('plaka');
    await page.locator('#tv-close').click();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await expect(resting).toBeHidden(); // back in the crate, not on the floor
  });

  test('opens and closes from the keyboard', async ({ page }) => {
    await page.locator('#drawer-tapes').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.crate')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#drawer-view')).toBeHidden();
  });
});

test('a boxed tape flies to the TV and back with full motion', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 15_000 });
  await page.locator('#drawer-tapes').click();
  await page.locator('.crate-tapes [data-tape="sasi"]').click();
  await expect(page.locator('#tv-view')).toBeVisible({ timeout: 15_000 });
  await page.locator('#tv-close').click();
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 15_000 });
  await expect(page.locator('[data-place="tape:sasi"] .tape-body')).toBeHidden();
});
