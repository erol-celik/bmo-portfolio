import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// What a recruiter, a link preview, a crawler or a screen reader gets from the page.
const slugs = readdirSync('src/content/cassettes').filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));

test.describe('first impression', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('has a heading, a favicon and link-preview metadata', async ({ page, request }) => {
    await page.goto('./');
    await expect(page.locator('h1')).toHaveText(/Erol Çelik/);
    const icon = await page.locator('link[rel="icon"]').getAttribute('href');
    expect((await request.get(icon!)).ok()).toBe(true);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toMatch(/^https:\/\/erol-celik\.github\.io\/bmo-portfolio\/.+\.png$/);
    expect((await request.get(new URL(og!).pathname.replace(/^\//, '/'))).ok()).toBe(true);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Erol Çelik/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.{40,}/);
  });

  test('lists every project as a plain link for crawlers and screen readers', async ({ page }) => {
    await page.goto('./');
    const links = page.locator('#project-index a');
    await expect(links).toHaveCount(slugs.length);
    for (const slug of slugs) await expect(page.locator(`#project-index a[href$="?tape=${slug}"]`)).toHaveCount(1);
  });

  test('image alt text follows the language', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio.lang', 'tr'));
    await page.goto('./?tape=portgame');
    const img = page.locator('#tv-body .tv-gallery img').first();
    await expect(img).toHaveAttribute('alt', 'Konteyner sahası, gemi ve görev panelleri');
    await page.locator('#tv-lang').click();
    await expect(img).toHaveAttribute('alt', 'The container yard, the ship and the task panels');
  });

  test('browser forward after closing a tape keeps URL and scene in step', async ({ page }) => {
    await page.goto('./');
    await page.locator('.cassette[data-slug="plaka"]').click();
    await page.locator('#holo-play').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    await page.locator('#tv-close').click();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await page.goForward();
    await page.waitForTimeout(300);
    const scene = await page.locator('html').getAttribute('data-scene');
    const hasTape = new URL(page.url()).searchParams.has('tape');
    expect(hasTape).toBe(scene === 'tv');
  });
});

test.describe('first-visit hint', () => {
  test('points at the tapes until one is opened, then stays away', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const hint = page.locator('#tape-hint');
    await expect(hint).toBeVisible();
    await page.locator('.cassette[data-slug="plaka"]').click();
    await expect(hint).toBeHidden();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await expect(hint).toBeHidden();
  });
});
