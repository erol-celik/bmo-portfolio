// Regenerates public/og.png and docs/images/*.png. Run `npm run preview -- --host 127.0.0.1` first, then `npm run screenshots`.
import { chromium, devices } from '@playwright/test';
const u = 'http://127.0.0.1:4321/bmo-portfolio/';
const b = await chromium.launch();
const ctx = async (opts) => {
  const c = await b.newContext({ ...opts, reducedMotion: 'reduce' });
  await c.addInitScript(() => { try { localStorage.setItem('portfolio.hinted', '1'); localStorage.setItem('portfolio.lang', 'en'); } catch {} });
  return c.newPage();
};
let p = await ctx({ viewport: { width: 1200, height: 630 } });
await p.goto(u); await p.waitForTimeout(700); await p.screenshot({ path: 'public/og.png' });
p = await ctx({ viewport: { width: 1440, height: 900 } });
await p.goto(u); await p.waitForTimeout(700); await p.screenshot({ path: 'docs/images/room.png' });
await p.locator('.cassette[data-slug="sticky-reminder"]').click(); await p.waitForTimeout(500); await p.screenshot({ path: 'docs/images/hologram.png' });
await p.goto(u + '?tape=sasi'); await p.waitForTimeout(700); await p.screenshot({ path: 'docs/images/tv.png' });
p = await ctx({ ...devices['Pixel 7'] });
await p.goto(u); await p.waitForTimeout(700); await p.screenshot({ path: 'docs/images/phone.png' });
await b.close();
