import { expect, test } from '@playwright/test';

// The dresser under the TV: top drawer = certificates, bottom drawer = internship logbook.
test.describe('dresser drawers', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('portfolio.hinted', '1');
      localStorage.setItem('portfolio.lang', 'en');
    });
  });

  test('certificates: open a sheet, step back with Esc twice', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-certificates').click();
    const view = page.locator('#drawer-view');
    await expect(view).toBeVisible();
    await expect(view.locator('[data-drawer-item]')).toHaveCount(5);
    await view.locator('[data-drawer-item="makine-ogrenmesi"]').click();
    const item = page.locator('#drawer-item-view');
    await expect(item).toBeVisible();
    await expect(item.locator('img')).toHaveAttribute('alt', /Machine Learning/);
    await expect(item).toContainText('Participation certificate');
    await page.keyboard.press('Escape');
    await expect(item).toBeHidden();
    await expect(view).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(view).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    expect(new URL(page.url()).search).toBe('');
  });

  test('internships: tabs switch pages; Fakir shows photos and related tapes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-internships').click();
    const view = page.locator('#drawer-view');
    await expect(view.locator('[data-page="uab"]')).toBeVisible();
    await view.locator('[data-tab="fakir"]').click();
    const fakir = view.locator('[data-page="fakir"]');
    await expect(fakir).toBeVisible();
    await expect(view.locator('[data-page="uab"]')).toBeHidden();
    await expect(fakir.locator('img')).toHaveCount(3);
    await expect(fakir.locator('[data-tape]')).toHaveCount(2);
    await view.locator('[data-tab="aiesec"]').click();
    await expect(view.locator('[data-page="aiesec"]')).toContainText('AIESEC');
  });

  test('a related tape link closes the drawer and plays that tape', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-internships').click();
    await page.locator('#drawer-view [data-tab="fakir"]').click();
    await page.locator('#drawer-view [data-page="fakir"] [data-tape="plaka"]').click();
    await expect(page.locator('#tv-view')).toBeVisible();
    await expect(page).toHaveURL(/\?tape=plaka$/);
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
    await expect(page.locator('#drawer-view')).toBeHidden();
  });

  test('switching language with a drawer open swaps text and alt', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-internships').click();
    await page.locator('#drawer-view [data-tab="fakir"]').click();
    const img = page.locator('#drawer-view [data-page="fakir"] img').first();
    await expect(img).toHaveAttribute('alt', /breadboard/);
    await page.locator('#drawer-lang').click();
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'tr');
    await expect(img).toHaveAttribute('alt', /Breadboard üzerinde/);
    await expect(page.locator('#drawer-view [data-panel="internships"] .nb-tab .l-tr').first()).toBeVisible();
  });

  test('opens with motion too, and the keyboard reaches the drawers', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 15000 });
    await page.locator('#drawer-certificates').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#drawer-view')).toBeVisible();
    await page.locator('#drawer-close').click();
    await expect(page.locator('#drawer-view')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle');
  });

  test('the open drawer never scrolls sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    for (const id of ['#drawer-certificates', '#drawer-internships']) {
      await page.locator(id).click();
      await expect(page.locator('#drawer-view')).toBeVisible();
      const wide = await page.evaluate(() => {
        const v = document.getElementById('drawer-view')!;
        return v.scrollWidth > v.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1;
      });
      expect(wide, id).toBe(false);
      await page.keyboard.press('Escape');
      await expect(page.locator('#drawer-view')).toBeHidden();
    }
  });
});

test.describe('drawer review fixes', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('portfolio.hinted', '1');
      localStorage.setItem('portfolio.lang', 'en');
    });
  });

  test('each drawer dialog is named after its own drawer', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-internships').click();
    await expect(page.getByRole('dialog', { name: 'Internships' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('#drawer-certificates').click();
    await expect(page.getByRole('dialog', { name: 'Certificates' })).toBeVisible();
    await page.locator('#drawer-view [data-drawer-item="makine-ogrenmesi"]').click();
    await expect(page.getByRole('dialog', { name: 'Machine Learning' })).toBeVisible();
  });

  test('reduced motion: drawer sheets and tabs have no transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.locator('#drawer-certificates').click();
    expect(await page.locator('.cert-sheet').first().evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
    await page.keyboard.press('Escape');
    await page.locator('#drawer-internships').click();
    expect(await page.locator('.nb-tab').first().evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
  });

  test('closing one drawer and quickly opening the other leaves no front pulled out', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'idle', { timeout: 15000 });
    await page.locator('#drawer-certificates').click();
    await expect(page.locator('#drawer-view')).toBeVisible();
    await page.waitForTimeout(1200);
    await page.locator('#drawer-close').click();
    await page.waitForTimeout(200);
    await page.locator('#drawer-internships').click({ force: true });
    await expect(page.locator('#drawer-view [data-panel="internships"]')).toBeVisible();
    await page.waitForTimeout(1500);
    const t = await page.locator('#drawer-certificates .drawer-front').evaluate((e) => getComputedStyle(e).transform);
    expect(t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)', t).toBe(true);
  });
});
