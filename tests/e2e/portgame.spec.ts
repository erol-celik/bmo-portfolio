import { expect, test } from '@playwright/test';

test.describe('PortGame tape', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./?tape=portgame');
    await expect(page.locator('#tv-view')).toBeVisible();
  });

  test('desktop: the game runs inside the TV, muted until the radio is on', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    const frame = page.frameLocator('iframe#game');
    await expect(frame.locator('#gameCanvas')).toBeAttached();
    const game = page.frames().find((f) => f.url().includes('games/portgame'))!;
    await expect.poll(() => game.evaluate(() => (window as unknown as { __portfolioMuted: boolean }).__portfolioMuted)).toBe(true);
  });

  test('mobile: no game, a note and screenshots instead', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'mobile only');
    await expect(page.locator('iframe#game')).toHaveCount(0);
    await expect(page.locator('#tv-view')).toContainText('Open on a desktop to play this tape');
    await expect(page.locator('#tv-view .tv-gallery img').first()).toBeVisible();
  });
});
