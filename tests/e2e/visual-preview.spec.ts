import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`store badges show a dismissible notice at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const dialog = page.getByRole('dialog', { name: 'Soon' });
    for (const [store, platform] of [['App Store', 'iPhone'], ['Google Play', 'Android']]) {
      const badge = page.getByRole('button', { name: store, exact: true });
      await badge.click();
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(platform);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(badge).toBeFocused();
      await expect(page).toHaveURL('/');
    }
  });
}

test('the guided demo credits Gemini without presenting a model selector or claiming active AI', async ({ page }) => {
  await page.goto('/#demo');
  const workspaceBar = page.locator('.workspace-bar');
  await expect(workspaceBar.getByText('Agente de Onto', { exact: true })).toBeVisible();
  await expect(workspaceBar.getByText('Powered by Gemini', { exact: true })).toBeVisible();
  await expect(workspaceBar.getByRole('combobox')).toHaveCount(0);
  await expect(workspaceBar.getByRole('list', { name: 'Proveedores de IA' })).toHaveCount(0);
  await expect(page.locator('#demo-mode')).toHaveText('Simulación guiada · Sin IA activa');
});

test('the provider page previews search without collecting registration data', async ({ page }) => {
  await page.goto('/#proveedores');
  const providerBanner = page.getByRole('region', { name: 'Ofrece tus servicios en Onto.' });
  await expect(page.locator('#demo').getByRole('region', { name: 'Ofrece tus servicios en Onto.' })).toHaveCount(0);
  await providerBanner.getByRole('link', { name: 'Quiero ofrecer mis servicios' }).click();
  await expect(page).toHaveURL(/\/proveedores\.html$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ofrece tus servicios. Haz que te encuentren.');
  await expect(page.getByText('Clases de guitarra a domicilio en Zapopan')).toBeVisible();
  await expect(page.getByText('Perfil de ejemplo')).toBeVisible();
  const guide = page.getByRole('region', { name: 'Cómo usarás Onto como proveedor.' });
  await expect(guide.getByRole('heading', { level: 3 })).toHaveText([
    'Publica tus servicios', 'Recibe solicitudes', 'Envía tu cotización',
  ]);
  await expect(guide.getByRole('link', { name: 'Ver la demo como cliente' })).toHaveAttribute('href', './index.html#demo');
  await page.getByRole('button', { name: 'Registrarme como proveedor Soon' }).click();
  const dialog = page.getByRole('dialog', { name: 'Soon' });
  await expect(dialog).toContainText('El registro de proveedores aún no está abierto');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Volver a Onto' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('El equipo ideal.');
});
