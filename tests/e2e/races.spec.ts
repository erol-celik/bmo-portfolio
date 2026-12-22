import { expect, test } from '@playwright/test';

// Fast input while animations run (final review findings).
test.describe('input during animations', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try { localStorage.setItem('portfolio.visits', '5'); } catch {}
    });
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 10_000 });
  });

  test('closing the board while it zooms in leaves no stuck overlay', async ({ page }) => {
    await page.locator('#corkboard').click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await expect(page.locator('#board-view')).toBeHidden();
  });

  test('reselecting a tape right after closing its hologram keeps it open', async ({ page }) => {
    const tape = page.locator('.cassette[data-slug="bookhub"]');
    await tape.click();
    await expect(page.locator('#hologram')).toBeVisible();
    await page.evaluate(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      setTimeout(() => (document.querySelector('.cassette[data-slug="bookhub"]') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })), 60);
    });
    await page.waitForTimeout(600);
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'preview');
    await expect(page.locator('#hologram')).toBeVisible();
  });

  test('a double Escape never leaves the site', async ({ page }) => {
    await page.locator('.cassette[data-slug="bookhub"]').click();
    await expect(page.locator('#hologram')).toBeVisible();
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await page.waitForTimeout(500);
    expect(page.url()).toContain('/bmo-portfolio/');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
  });
});
