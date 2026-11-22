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

  test('with music on the console stays put (no sway away from its cable), notes still rise', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    await page.locator('#radio').click();
    await page.locator('#radio-yes').click();
    const boxes: { x: number; y: number }[] = [];
    let notesSeen = 0;
    for (let i = 0; i < 12; i++) {
      const b = (await page.locator('#bmo-body').boundingBox())!;
      boxes.push({ x: b.x, y: b.y });
      notesSeen = Math.max(notesSeen, await page.locator('.bmo-note').evaluateAll((ns) => ns.filter((n) => Number(getComputedStyle(n).opacity) > 0.1).length));
      await page.waitForTimeout(120);
    }
    const spread = (k: 'x' | 'y') => Math.max(...boxes.map((b) => b[k])) - Math.min(...boxes.map((b) => b[k]));
    expect(spread('x')).toBeLessThan(0.5);
    expect(spread('y')).toBeLessThan(0.5);
    expect(notesSeen).toBeGreaterThan(0);
  });

  test('the cable stays in the plug while the console stands up and sits down', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 6000 });
    // distance (screen px) from the cable's console end to the plug's outer edge
    const gap = () =>
      page.evaluate(() => {
        const cable = [...document.querySelectorAll<SVGPathElement>('.bmo-cable')].find((c) => getComputedStyle(c).display !== 'none')!;
        const plug = document.querySelector<SVGGraphicsElement>('#bmo-plug rect')!;
        const toScreen = (n: SVGGraphicsElement, x: number, y: number) => new DOMPoint(x, y).matrixTransform(n.getScreenCTM()!);
        const s = cable.getPointAtLength(0);
        const a = toScreen(cable, s.x, s.y), b = toScreen(plug, 167, 49);
        return Math.hypot(a.x - b.x, a.y - b.y);
      });
    expect(await gap()).toBeLessThan(3);
    const before = (await page.locator('#bmo-plug').boundingBox())!.y;
    await page.locator(`.cassette[data-slug="${SLUG}"]`).click();
    await page.locator('#holo-play').click();
    let maxGap = 0, rose = false;
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(60);
      maxGap = Math.max(maxGap, await gap());
      if ((await page.locator('#bmo-plug').boundingBox())!.y < before - 5) rose = true;
    }
    expect(rose).toBe(true);
    expect(maxGap).toBeLessThan(3);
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
