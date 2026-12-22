import { expect, test } from '@playwright/test';

test.describe('tape photos', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('slides are large, change with the buttons and wrap around', async ({ page }) => {
    await page.goto('./?tape=sasi');
    const shot = page.locator('#tv-body .slide').first();
    await expect(shot).toBeVisible();
    const screen = (await page.locator('#tv-body').boundingBox())!;
    const img = (await shot.locator('img').boundingBox())!;
    expect(Math.max(img.width / screen.width, img.height / screen.height)).toBeGreaterThan(0.5);
    const caption = page.locator('#tv-body [data-caption]:visible');
    await expect(caption).toContainText('1/3');
    await page.locator('#tv-body [data-step="1"]').click();
    await expect(caption).toContainText('2/3');
    await page.locator('#tv-body [data-go="2"]').click();
    await expect(caption).toContainText('3/3');
    await page.locator('#tv-body [data-step="1"]').click();
    await expect(caption).toContainText('1/3');
  });

  test('a photo opens full screen; Escape closes only the photo', async ({ page }) => {
    await page.goto('./?tape=sasi');
    await page.locator('#tv-body .slide').first().click();
    const zoom = page.locator('#photo-zoom');
    await expect(zoom).toBeVisible();
    const first = await zoom.locator('img').getAttribute('src');
    await page.keyboard.press('ArrowRight');
    await expect(zoom.locator('img')).not.toHaveAttribute('src', first!);
    await page.keyboard.press('Escape');
    await expect(zoom).toBeHidden();
    await expect(page.locator('#tv-view')).toBeVisible();
    await expect(page.locator('#tv-body [data-caption]:visible')).toContainText('2/3');
    await page.keyboard.press('Escape');
    await expect(page.locator('#tv-view')).toBeHidden();
  });

  test('phone screenshots sit in drawn phones', async ({ page }) => {
    await page.goto('./?tape=dream-catcher');
    await expect(page.locator('#tv-body .phone')).toHaveCount(3);
    await page.locator('#tv-body .phone').first().click();
    await expect(page.locator('#photo-zoom')).toBeVisible();
  });

  test('closing the tv while a photo is open leaves nothing behind', async ({ page }) => {
    await page.goto('./?tape=sasi');
    await page.locator('#tv-body .slide').first().click();
    await page.locator('#tv-close').click();
    await expect(page.locator('#tv-view')).toBeHidden();
    await page.goto('./?tape=bookhub');
    await expect(page.locator('#photo-zoom')).toBeHidden();
    await expect(page.locator('#tv-body .slide').first()).toBeVisible();
  });
});
