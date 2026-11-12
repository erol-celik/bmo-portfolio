import { expect, test, type Page } from '@playwright/test';

async function countAudioContexts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __ac: number; AudioContext: typeof AudioContext };
    w.__ac = 0;
    const Original = w.AudioContext;
    w.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.__ac++;
      }
    };
  });
}
const contexts = (page: Page) => page.evaluate(() => (window as unknown as { __ac: number }).__ac);

test.describe('radio', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await countAudioContexts(page);
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
  });

  test('the site stays silent through a whole tape', async ({ page }) => {
    await page.locator('.cassette').first().click();
    await page.locator('#holo-play').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    await page.locator('#tv-close').click();
    expect(await contexts(page)).toBe(0);
  });

  test('saying no keeps it silent', async ({ page }) => {
    await page.locator('#radio').click();
    await expect(page.locator('#radio-bubble')).toBeVisible();
    await expect(page.locator('#radio-bubble')).toContainText('music?');
    await page.locator('#radio-no').click();
    await expect(page.locator('#radio-bubble')).toBeHidden();
    expect(await contexts(page)).toBe(0);
    await expect(page.locator('#radio')).toHaveAttribute('data-on', 'false');
  });

  test('yes turns it on, one tap turns it off', async ({ page }) => {
    await page.locator('#radio').click();
    await page.locator('#radio-yes').click();
    await expect(page.locator('#radio')).toHaveAttribute('data-on', 'true');
    expect(await contexts(page)).toBe(1);
    await page.locator('#radio').click();
    await expect(page.locator('#radio')).toHaveAttribute('data-on', 'false');
    await expect(page.locator('#radio-bubble')).toBeHidden();
  });
});
