import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

type Tape = { slug: string; title: string; summary: { tr: string; en: string }; description: { tr: string; en: string }; status: string };
const tapes: Tape[] = readdirSync('src/content/cassettes')
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(`src/content/cassettes/${f}`, 'utf8')) }));
const tape = tapes.find((t) => t.slug === 'portfolio-tape')!;
const firstWords = (s: string) => s.split(' ').slice(0, 4).join(' ');

async function openRoom(page: Page, lang: 'tr' | 'en' = 'en', search = '') {
  await page.addInitScript((l) => {
    try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('portfolio.lang', l); sessionStorage.setItem('seeded', '1'); } } catch {}
  }, lang);
  await page.goto(`./${search}`);
  await expect(page.locator('html')).toHaveAttribute('data-scene', /idle|tv/);
}

const cassette = (page: Page, slug: string) => page.locator(`.cassette[data-slug="${slug}"]`);

test.describe('scene flow', () => {
  test('tape → hologram → play → tv → close', async ({ page }) => {
    await openRoom(page);
    await cassette(page, tape.slug).click();
    const holo = page.locator('#hologram');
    await expect(holo).toBeVisible();
    await expect(holo).toContainText(tape.title);
    await expect(holo).toContainText(tape.summary.en);

    await page.locator('#holo-play').click();
    const tv = page.locator('#tv-view');
    await expect(tv).toBeVisible();
    await expect(tv).toContainText(firstWords(tape.description.en));
    await expect(page).toHaveURL(/\?tape=portfolio-tape$/);

    await page.locator('#tv-close').click();
    await expect(tv).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    expect(new URL(page.url()).search).toBe('');
  });

  test('tapping outside the hologram closes it', async ({ page }) => {
    await openRoom(page);
    await cassette(page, tape.slug).click();
    await expect(page.locator('#hologram')).toBeVisible();
    await page.locator('#holo-backdrop').click({ position: { x: 5, y: 5 } });
    await expect(page.locator('#hologram')).toBeHidden();
  });

  test('a deep link opens the tape on the tv', async ({ page }) => {
    await openRoom(page, 'en', '?tape=portfolio-tape');
    await expect(page.locator('#tv-view')).toBeVisible();
    await expect(page.locator('#tv-view')).toContainText(tape.title);
  });

  test('an unknown deep link just opens the room', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openRoom(page, 'en', '?tape=nope');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await expect(page.locator('#tv-view')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('browser back steps back instead of leaving the site', async ({ page }) => {
    await openRoom(page);
    const start = page.url();
    await cassette(page, tape.slug).click();
    await expect(page.locator('#hologram')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#hologram')).toBeHidden();
    expect(page.url()).toBe(start);

    await cassette(page, tape.slug).click();
    await page.locator('#holo-play').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#tv-view')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    expect(page.url()).toBe(start);
  });

  test('switching language keeps the tv open and the url', async ({ page }) => {
    await openRoom(page, 'en');
    await cassette(page, tape.slug).click();
    await page.locator('#holo-play').click();
    await expect(page.locator('#tv-view')).toContainText(firstWords(tape.description.en));
    await page.locator('#tv-lang').click();
    await expect(page.locator('#tv-view')).toContainText(firstWords(tape.description.tr));
    await expect(page.locator('#tv-view')).toBeVisible();
    await expect(page).toHaveURL(/\?tape=portfolio-tape$/);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'tr');
  });

  test('the wall switch flips the language', async ({ page }) => {
    await openRoom(page, 'en');
    await page.locator('#lang-switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'tr');
    await page.locator('#lang-switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'en');
  });

  test('cork board → card → back → room', async ({ page }) => {
    await openRoom(page);
    await page.locator('#corkboard').click();
    await expect(page.locator('#board-view')).toBeVisible();
    await page.locator('#board-view [data-board-item="contact"]').click();
    await expect(page.locator('#board-item-view')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#board-item-view')).toBeHidden();
    await expect(page.locator('#board-view')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#board-view')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
  });

  test('keyboard: Enter opens a tape, Escape closes', async ({ page }) => {
    await openRoom(page);
    await cassette(page, tape.slug).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#hologram')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#hologram')).toBeHidden();
  });

  for (const t of tapes.filter((x) => x.status === 'in-progress').slice(0, 1)) {
    test(`in-progress tape "${t.slug}" is labelled`, async ({ page }) => {
      await openRoom(page);
      await cassette(page, t.slug).click();
      await expect(page.locator('#hologram')).toContainText('still recording');
    });
  }
});
