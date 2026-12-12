import { expect, test } from '@playwright/test';

for (const [path, width] of [['/', 320], ['/proveedores.html', 1280]] as const) {
  test(`the footer on ${path} groups links and keeps demo claims accurate at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(path);
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByText('Proyecto del Deskathon')).toHaveCount(0);
    await expect(footer.getByText('Agente con Google ADK y Gemini')).toBeVisible();
    await expect(footer).toContainText('la IA solo se activa en el modo privado');
    await expect(footer).toContainText('proveedores y cotizaciones ficticios');
    const github = footer.getByRole('navigation', { name: 'Onto en GitHub' });
    await expect(github.getByRole('link', { name: 'Repositorio de Onto' })).toHaveAttribute('href', 'https://github.com/BrUn3y/onto');
    await expect(github.getByRole('link', { name: 'Edgar Bruney' })).toHaveAttribute('href', 'https://github.com/BrUn3y');
    const videos = footer.getByRole('navigation', { name: 'Videos de Onto' });
    await expect(videos.getByRole('link', { name: 'Video de presentación' })).toHaveAttribute('href', 'https://youtu.be/jvDGS1RnSWY');
    await expect(videos.getByRole('link', { name: 'Demo grabada con Gemini' })).toHaveAttribute('href', './demo-video/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await videos.getByRole('link', { name: 'Reel de Onto' }).click();
    await expect(page).toHaveURL(/\/demo-video\/reel\.html$/);
    await expect(page.getByRole('heading', { name: 'Reel de Onto' })).toBeVisible();
    await expect(page.locator('video[controls] source')).toHaveAttribute('src', 'onto-reel.mp4');
  });
}

test('the reel asset is served as a local, seekable MP4', async ({ request }) => {
  const response = await request.get('/demo-video/onto-reel.mp4', { headers: { Range: 'bytes=0-63' } });
  expect(response.status()).toBe(206);
  expect(response.headers()['content-type']).toBe('video/mp4');
  expect((await response.body()).toString('ascii', 4, 8)).toBe('ftyp');
});
