import { expect, test } from '@playwright/test';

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
  await page.getByRole('link', { name: 'Quiero ofrecer mis servicios' }).click();
  await expect(page).toHaveURL(/\/proveedores\.html$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ofrece tus servicios. Haz que te encuentren.');
  await expect(page.getByText('Clases de guitarra a domicilio en Zapopan')).toBeVisible();
  await expect(page.getByText('Perfil de ejemplo')).toBeVisible();
  await page.getByRole('button', { name: 'Registrarme como proveedor Soon' }).click();
  const dialog = page.getByRole('dialog', { name: 'Soon' });
  await expect(dialog).toContainText('El registro de proveedores aún no está abierto');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Volver a Onto' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('El equipo ideal.');
});
