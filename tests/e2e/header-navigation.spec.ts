import { expect, test } from '@playwright/test';

const sections = [
  ['Cómo funciona', 'how'],
  ['Demo', 'demo'],
  ['Para proveedores', 'proveedores'],
  ['Preguntas frecuentes', 'faq'],
] as const;

for (const width of [320, 600, 1280]) {
  test(`shows the logo and all header links at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const header = page.getByRole('banner');
    const brand = header.getByRole('link', { name: 'Inicio de Onto', exact: true });
    await expect(brand.locator('img')).toBeInViewport();
    await expect(header.getByText('Tú eliges', { exact: true })).toHaveCount(0);
    const nav = header.getByRole('navigation', { name: 'Navegación principal' });
    for (const [label, id] of sections) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeInViewport();
      await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `#${id}`);
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(header.getByRole('link', { name: 'Prueba la demo' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('a mobile header option can be reached with the keyboard and opens its section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await nav.getByRole('link', { name: 'Demo', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Para proveedores' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#proveedores$/);
  await expect(page.locator('#proveedores')).toBeInViewport();
});
