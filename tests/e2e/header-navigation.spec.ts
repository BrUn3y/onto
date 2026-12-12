import { expect, test } from '@playwright/test';

const sections = [
  ['Cómo funciona', 'how'],
  ['Demo', 'demo'],
  ['Para proveedores', 'proveedores'],
  ['Preguntas frecuentes', 'faq'],
] as const;

for (const width of [320, 390, 600, 740, 741, 1280]) {
  test(`navigation and demo CTA work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const header = page.getByRole('banner');
    const brand = header.getByRole('link', { name: 'Inicio de Onto', exact: true });
    await expect(brand.locator('img')).toBeInViewport();
    await expect(header.getByText('Tú eliges', { exact: true })).toHaveCount(0);
    const toggle = header.getByRole('button', { name: 'Menú de navegación' });
    const nav = header.locator('#site-nav');
    await expect(header.getByRole('link', { name: 'Prueba la demo' })).toBeInViewport();
    if (width <= 740) {
      await expect(toggle).toBeInViewport();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toHaveAttribute('aria-controls', 'site-nav');
      await expect(nav).toBeHidden();
      const size = await toggle.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(44);
      expect(size?.height).toBeGreaterThanOrEqual(44);
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    } else {
      await expect(toggle).toBeHidden();
    }
    for (const [label, id] of sections) {
      const link = nav.getByRole('link', { name: label, exact: true });
      await expect(link).toBeInViewport();
      await expect(link).toHaveAttribute('href', `#${id}`);
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('the mobile menu supports keyboard navigation, Escape, and focus after selecting a section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Menú de navegación' });
  const nav = page.locator('#site-nav');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Cómo funciona' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(nav).toBeHidden();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Para proveedores' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#proveedores$/);
  await expect(page.locator('#proveedores')).toBeFocused();
  await expect(page.locator('#proveedores')).toBeInViewport();
  await expect(nav).toBeHidden();
});

test('the menu resets when switching to desktop and back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Menú de navegación' });
  const nav = page.locator('#site-nav');
  await toggle.click();
  await expect(nav).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 850 });
  await expect(toggle).toBeHidden();
  await expect(nav).toBeVisible();
  await page.setViewportSize({ width: 390, height: 850 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toBeHidden();
});

test('mobile navigation remains available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 850 } });
  try {
    const page = await context.newPage();
    await page.goto(baseURL!);
    await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Menú de navegación' })).toBeHidden();
  } finally {
    await context.close();
  }
});
