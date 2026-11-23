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

  test('the tv ✕ pressed before the zoom settles is not lost', async ({ page }) => {
    await openRoom(page);
    await cassette(page, tape.slug).click();
    await page.locator('#holo-play').click();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'inserting');
    // the ✕ is pressed as soon as the screen shows, before the zoom has finished
    await expect(page.locator('#tv-view')).toBeVisible();
    await page.evaluate(() => document.getElementById('tv-close')!.click());
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 15000 });
    await expect(page.locator('#tv-view')).toBeHidden();
    expect(new URL(page.url()).search).toBe('');
  });

  test('the same tape played again flies into the slot, and the eject copy never flashes at home', async ({ page }) => {
    await openRoom(page);
    // Track how close the flying copy of the tape gets to the console's slot during each insert.
    await page.evaluate(() => {
      const w = window as unknown as { __near: number[]; __shown: number[] };
      w.__near = [];
      w.__shown = [];
      const slot = document.getElementById('bmo-slot')!;
      const camera = document.getElementById('camera')!;
      new MutationObserver((muts) => {
        for (const m of muts)
          for (const n of m.addedNodes) {
            if (!(n instanceof SVGGElement) || n.getAttribute('aria-hidden') !== 'true') continue;
            const i = w.__near.push(Infinity) - 1;
            // how visible the copy is on the first frame it exists
            requestAnimationFrame(() => (w.__shown[i] = Number(getComputedStyle(n).opacity)));
            const tick = () => {
              if (!n.isConnected) return;
              const a = n.getBoundingClientRect(), s = slot.getBoundingClientRect();
              const d = Math.hypot(a.x + a.width / 2 - (s.x + s.width / 2), a.y + a.height / 2 - (s.y + s.height / 2));
              w.__near[i] = Math.min(w.__near[i], d);
              requestAnimationFrame(tick);
            };
            tick();
          }
      }).observe(camera, { childList: true });
    });
    for (let round = 0; round < 2; round++) {
      await cassette(page, tape.slug).click();
      await page.locator('#holo-play').click();
      await expect(page.locator('html')).toHaveAttribute('data-scene', 'tv');
      await page.keyboard.press('Escape');
      await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    }
    const { near, shown } = await page.evaluate(() => {
      const w = window as unknown as { __near: number[]; __shown: number[] };
      return { near: w.__near, shown: w.__shown };
    });
    // two rounds, each with an insert and an eject copy; the insert copies must reach the slot
    expect(near.length).toBe(4);
    expect(near[0]).toBeLessThan(40);
    expect(near[2]).toBeLessThan(40);
    // an eject copy is born at the tape's resting spot and must not flash there before leaving the slot
    expect(shown[1]).toBe(0);
    expect(shown[3]).toBe(0);
    await expect(page.locator(`[data-place="tape:${tape.slug}"]`)).not.toHaveAttribute('data-svg-origin', /.*/);
  });

  test('the tv prompt follows the language switch', async ({ page }) => {
    await openRoom(page, 'tr');
    await expect(page.locator('#tv-insert .l-tr')).toBeVisible();
    await expect(page.locator('#tv-insert .l-en')).toBeHidden();
    await page.locator('#lang-switch').click();
    await expect(page.locator('#tv-insert .l-en')).toBeVisible();
    await expect(page.locator('#tv-insert .l-tr')).toBeHidden();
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

test('a video tape shows its poster and the video file is served under the site base', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('portfolio.hinted', '1'));
  await page.goto('./?tape=nextion-tetris');
  const video = page.locator('#tv-body video');
  await expect(video).toBeVisible();
  const poster = await video.getAttribute('poster');
  expect(poster, 'poster').toBeTruthy();
  expect((await request.get(poster!)).ok(), poster!).toBe(true);
  const src = (await video.getAttribute('src'))!;
  expect(src).toMatch(/\/bmo-portfolio\/media\/nextion-tetris\.mp4$/);
  expect((await request.head(src)).ok(), src).toBe(true);
});
