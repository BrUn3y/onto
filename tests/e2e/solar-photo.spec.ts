import { expect, test, type Locator } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const demoPath = '/?demo=connected#demo';
const photoName = 'ejemplo-techo-solar.png';
const photoFile = fileURLToPath(new URL(`./fixtures/${photoName}`, import.meta.url));
const brief = {
  scope: 'Quiero instalar paneles solares en una casa de ejemplo e incluir el trámite con CFE.',
  location: 'Zapopan, Jalisco',
  timing: 'En el próximo mes',
  budget: 'Hasta $85,000 MXN',
};
const note = 'Foto del proyecto, visible solo en este dispositivo';
const providers = [
  { id: 'solar-loma', name: 'Solar Loma', totalMxn: 72000, weeks: 5, includesCfe: false, exclusions: 'Gestión y trámite con CFE.' },
  { id: 'voltio-verde', name: 'Voltio Verde', totalMxn: 79000, weeks: 4, includesCfe: true, exclusions: 'No incluye adecuaciones al techo.' },
];

type ObservedWrite = { method: string; path: string; body: unknown };

async function expectLocalPhoto(image: Locator) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('src', /^blob:http:\/\/127\.0\.0\.1:/);
  // An img element alone isn't proof that Chromium could read the attached file.
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(320);
}

test('attach a local photo, save the solar brief, and receive two quotes without sending the photo', async ({ page, context, baseURL }) => {
  const writes: ObservedWrite[] = [];
  const unexpected: string[] = [];
  const getEndpoints = new Set(['/api/capabilities', '/api/project', '/api/invitation']);
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (url.protocol === 'blob:' || url.protocol === 'data:') return route.continue();
    if (url.origin !== baseURL || url.href.includes(photoName)) {
      unexpected.push(`Unexpected destination or photo reference: ${method} ${url.origin}${url.pathname}`);
      return route.abort();
    }
    if (method !== 'GET') {
      const body = request.postData();
      writes.push({
        method,
        path: url.pathname + url.search,
        body: request.headers()['content-type'] === 'application/json' && body ? JSON.parse(body) : body,
      });
    } else if (url.pathname.startsWith('/api/') && (!getEndpoints.has(url.pathname) || url.search)) {
      unexpected.push(`Unexpected API read: ${url.pathname}`);
    }
    return route.continue();
  });

  await page.goto(demoPath);
  await expect(page.locator('#demo-mode')).toHaveText('Demo local · Sin IA activa');
  await page.getByLabel('Adjuntar una foto').setInputFiles(photoFile);
  await expect(page.locator('#attachment-name')).toHaveText(photoName);
  await expectLocalPhoto(page.getByAltText('Vista previa de la foto seleccionada'));
  await page.getByRole('textbox', { name: 'Tu mensaje' }).fill(brief.scope);
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('#attachment-preview')).toBeHidden();
  await expectLocalPhoto(page.getByRole('log').getByAltText(note));

  for (const answer of [brief.location, brief.timing, brief.budget]) {
    await page.getByRole('button', { name: answer, exact: true }).click();
  }
  await expect(page.locator('#project-status')).toHaveText('Borrador listo');
  await expect(page.getByRole('button', { name: /Aprobar invitación/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Preparar WhatsApp' })).toHaveCount(0);
  expect(writes).toEqual([]);
  await page.getByRole('button', { name: 'Confirmar y guardar proyecto' }).click();
  await expect(page.getByRole('button', { name: 'Preparar WhatsApp' })).toBeVisible();
  await expect(page.locator('#project-status')).toHaveText('Guardado');
  await expectLocalPhoto(page.getByRole('log').getByAltText(note));

  // Quote in reverse price order to prove the comparison sorts the two offers.
  const expectedWrites: ObservedWrite[] = [{ method: 'POST', path: '/api/projects', body: brief }];
  for (const [index, { id, name, ...quote }] of [...providers].reverse().entries()) {
    await page.getByRole('button', { name: `Aprobar invitación a ${name}` }).click();
    const invitation = context.waitForEvent('response', {
      predicate: (response) => new URL(response.url()).pathname === '/api/invitation',
    });
    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: `Abrir enlace de ${name} en otra pestaña` }).click();
    const providerPage = await popup;
    expect(await (await invitation).json()).toEqual({ providerName: name, status: 'pending' });
    await expect(providerPage.getByRole('heading', { name })).toBeVisible();
    await expect(providerPage.getByText(brief.scope, { exact: true })).not.toBeVisible();
    await expect(providerPage.locator('img[src^="blob:"]')).toHaveCount(0);
    await providerPage.getByRole('button', { name: 'Aceptar invitación' }).click();
    await providerPage.getByRole('button', { name: 'Llenar con un ejemplo' }).click();
    await providerPage.getByRole('button', { name: 'Enviar cotización' }).click();
    await expect(providerPage.getByText('Tu cotización quedó registrada.', { exact: false })).toBeVisible();
    await providerPage.close();
    await page.bringToFront();
    await expect(page.locator('.quote-card')).toHaveCount(index + 1, { timeout: 8_000 });
    expectedWrites.push(
      { method: 'POST', path: `/api/project/invitations/${id}`, body: null },
      { method: 'POST', path: '/api/invitation/accept', body: null },
      { method: 'POST', path: '/api/invitation/quote', body: { ...quote, warranty: '2 años en instalación' } },
    );
  }

  const verifyComparison = async () => {
    const quotes = page.locator('.quote-card');
    await expect(quotes.nth(0)).toContainText('Solar Loma · $72,000 MXN');
    await expect(quotes.nth(1)).toContainText('Voltio Verde · $79,000 MXN');
    await expect(page.locator('.comparison-note')).toContainText('no incluye el trámite con CFE');
  };
  await verifyComparison();
  await page.reload();
  await expect(page.locator('#project-status')).toHaveText('Guardado');
  await expect(page.locator('#brief')).toContainText(brief.scope);
  await verifyComparison();
  await expect(page.getByAltText(note)).toHaveCount(0);
  await expect(page.locator('img[src^="blob:"]')).toHaveCount(0);
  expect(writes).toEqual(expectedWrites);
  expect(unexpected).toEqual([]);
});

test('reject and remove attachments without adding an image to the conversation', async ({ page }) => {
  await page.goto(demoPath);
  await expect(page.locator('#demo-mode')).toHaveText('Demo local · Sin IA activa');
  const picker = page.getByLabel('Adjuntar una foto');
  const validation = page.getByText('Elige una foto JPG, PNG o WebP de hasta 8 MB.');
  for (const invalid of [
    { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('Not an image') },
    { name: 'excede-limite.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) },
  ]) {
    await picker.setInputFiles(invalid);
    await expect(validation).toBeVisible();
    await expect(page.locator('#attachment-preview')).toBeHidden();
  }
  await picker.setInputFiles(photoFile);
  await expectLocalPhoto(page.getByAltText('Vista previa de la foto seleccionada'));
  await expect(validation).toBeHidden();
  await page.getByRole('button', { name: 'Quitar la foto' }).click();
  await expect(page.locator('#attachment-preview')).toBeHidden();
  await page.getByRole('textbox', { name: 'Tu mensaje' }).fill(brief.scope);
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.getByRole('log')).toContainText(brief.scope);
  await expect(page.getByRole('log').getByAltText(note)).toHaveCount(0);
});
