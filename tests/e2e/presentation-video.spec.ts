import { expect, test } from '@playwright/test';

test('the presentation fits a 320 px viewport without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/#video');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const player = await page.locator('#onto-video').boundingBox();
  expect(player).not.toBeNull();
  expect(player!.x + player!.width).toBeLessThanOrEqual(320);
});

test('the presentation loads YouTube only on play and offers a direct link', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const embed = 'https://www.youtube-nocookie.com/embed/jvDGS1RnSWY?autoplay=1&playsinline=1';
  const youtubeRequests: string[] = [];
  page.on('request', request => {
    if (/(^|\.)(youtube(?:-nocookie)?\.com|youtu\.be|ytimg\.com|googlevideo\.com)$/.test(new URL(request.url()).hostname)) {
      youtubeRequests.push(request.url());
    }
  });
  await page.route(embed, route => route.fulfill({ contentType: 'text/html', body: '<title>YouTube player stub</title>' }));
  await page.goto('/#video');
  const section = page.locator('#video');
  const play = section.getByRole('button', { name: 'Reproducir el video de presentación de Onto' });
  const player = section.locator('iframe');
  await expect(play).toBeVisible();
  await expect.poll(() => section.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(1280);
  await expect(player).toHaveCount(0);
  expect(youtubeRequests).toEqual([]);
  const fallback = section.getByRole('link', { name: 'Ver en YouTube' });
  await expect(fallback).toHaveAttribute('href', 'https://youtu.be/jvDGS1RnSWY');
  await play.focus();
  const request = page.waitForRequest(embed);
  await page.keyboard.press('Enter');
  await request;
  await expect(player).toBeVisible();
  await expect(player).toHaveAttribute('title', 'Video de presentación de Onto');
  await expect(fallback).toBeVisible();
});
