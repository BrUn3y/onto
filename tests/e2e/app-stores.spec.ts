import { expect, test } from '@playwright/test';

test('store buttons show upcoming availability without leaving the site', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const url = page.url();
  const stores = page.getByRole('group', { name: 'Onto en tu celular' });
  const badge = stores.getByText('Soon', { exact: true });
  const dialog = page.getByRole('dialog', { name: 'Soon' });
  await expect(badge).toBeVisible();

  for (const [store, platform] of [['App Store', 'iPhone'], ['Google Play', 'Android']]) {
    const button = stores.getByRole('button', { name: store, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(`Onto para ${platform} aún no está disponible`)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cerrar aviso' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page).toHaveURL(url);
    expect(page.context().pages()).toHaveLength(1);
  }
});
