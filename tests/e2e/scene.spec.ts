import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const cassetteCount = readdirSync('src/content/cassettes').filter((f) => f.endsWith('.json')).length;

test.describe('room scene', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
  });

  test('shows the character, tv, board, radio and language switch', async ({ page }) => {
    for (const id of ['#bmo', '#tv', '#corkboard', '#radio', '#lang-switch']) {
      await expect(page.locator(id), id).toBeVisible();
    }
  });

  test('renders one tape per content file', async ({ page }) => {
    await expect(page.locator('.cassette')).toHaveCount(cassetteCount);
  });

  test('never names the character or the show', async ({ page }) => {
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/BMO|Beemo|Adventure Time/i);
    await expect(page).not.toHaveTitle(/BMO|Beemo/i);
  });

  test('has no horizontal scroll', async ({ page }) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('shows the fan-made note', async ({ page }) => {
    await expect(page.locator('footer.fan-note')).toBeVisible();
  });

  test('every tape sits fully inside the visible room', async ({ page }) => {
    const vp = page.viewportSize()!;
    for (const box of await page.locator('.cassette').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().toJSON()),
    )) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(vp.width);
      expect(box.bottom).toBeLessThanOrEqual(vp.height);
    }
  });
});
