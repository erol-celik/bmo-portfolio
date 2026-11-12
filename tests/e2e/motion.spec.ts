import { expect, test, type Page } from '@playwright/test';

const SLUG = 'portfolio-tape';

/** Records every opacity the boot line reaches, so a 0.6 s flash can't be missed. */
async function watchBootLine(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __boot: number[] }).__boot = [];
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.getElementById('tv-boot');
      if (!el) return;
      new MutationObserver(() => {
        (window as unknown as { __boot: number[] }).__boot.push(Number(getComputedStyle(el).opacity));
      }).observe(el, { attributes: true, attributeFilter: ['style'] });
    });
  });
}
const maxBoot = (page: Page) => page.evaluate(() => Math.max(0, ...(window as unknown as { __boot: number[] }).__boot));

test.describe('motion', () => {
  test('the intro plays once, then the room waits for a tape', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'intro');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    await expect(page.locator('#tv-insert')).toBeVisible();
  });

  test('first visit flashes the boot line, a return visit does not', async ({ page }) => {
    await watchBootLine(page);
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    expect(await maxBoot(page)).toBeGreaterThan(0.5);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    expect(await maxBoot(page)).toBeLessThan(0.1);
  });

  test('a return visit has a short intro', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    await page.reload();
    const t0 = Date.now();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  test('clicks during the insert animation are ignored', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    await page.locator(`.cassette[data-slug="${SLUG}"]`).click();
    await page.locator('#holo-play').click();
    await page.keyboard.press('Escape');
    await page.locator('#tv-close').click({ force: true, trial: true }).catch(() => {});
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'tv', { timeout: 4000 });
    await expect(page.locator('#tv-view')).toBeVisible();
    await expect(page).toHaveURL(/\?tape=portfolio-tape$/);
  });

  test('reduced motion: play reaches the tv almost instantly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 1500 });
    await page.locator(`.cassette[data-slug="${SLUG}"]`).click();
    const t0 = Date.now();
    await page.locator('#holo-play').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(300);
  });
});
