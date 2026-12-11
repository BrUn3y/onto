import { expect, test, type BrowserContext } from '@playwright/test';

const site = 'http://127.0.0.1:48172';
const publicApi = 'https://public.onto.example';
const geminiApi = 'https://private.onto.example';
const code = 'c'.repeat(43);
const owner = 'o'.repeat(43);
const invite = 'i'.repeat(43);
const brief = { scope: 'Instalación solar de ejemplo', location: 'Zapopan', timing: 'Un mes', budget: 'Hasta $85,000 MXN' };
const provider = { id: 'solar-loma', name: 'Solar Loma', status: 'uninvited', quote: null, inviteToken: null };

async function mockHosted(context: BrowserContext, privateCapabilities = { gemini: true, publicDemo: false }) {
  const calls: { origin: string; path: string; auth?: string; code?: string }[] = [];
  await context.route('https://*.onto.example/api/**', async route => {
    const request = route.request();
    const { origin, pathname: path } = new URL(request.url());
    const headers = {
      'access-control-allow-origin': site,
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type, x-onto-demo-key',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const { authorization: auth, 'x-onto-demo-key': supplied } = request.headers();
    calls.push({ origin, path, auth, code: supplied });
    const send = (json: unknown, status = 200) => route.fulfill({ headers, json, status });
    if (path === '/api/capabilities') {
      if (origin === publicApi) return send({ gemini: false, publicDemo: true });
      return supplied === code ? send(privateCapabilities) : send({ detail: 'El código de acceso de la demo no es válido.' }, 401);
    }
    if (path === '/api/invitation' && auth === `Bearer ${invite}`) {
      return send({ providerName: origin === geminiApi ? 'Solar Loma' : 'Voltio Verde', status: 'pending' });
    }
    if (origin === geminiApi) {
      if (path === '/api/agent/draft' && supplied === code) return send({ message: 'Revisa el borrador.', brief });
      if (path === '/api/agent/projects' && supplied === code) {
        expect(request.postDataJSON()).toEqual({ approved: true, brief });
        return send({ projectKey: owner, project: { brief, providers: [provider] } }, 201);
      }
      if (path === '/api/project' && auth === `Bearer ${owner}`) return send({ brief, providers: [provider] });
      if (path === '/api/project/invitations/solar-loma' && auth === `Bearer ${owner}`) {
        return send({ brief, providers: [{ ...provider, status: 'pending', inviteToken: invite }] });
      }
    }
    return send({ detail: 'Unexpected request in the fixture.' }, 500);
  });
  return calls;
}

test('guided and public solar modes do not contact the private Gemini API', async ({ page, context }) => {
  const calls = await mockHosted(context);
  await page.goto(site + '/#demo');
  await expect(page.getByText('Simulación guiada · Sin IA activa')).toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole('link', { name: 'Probar el flujo solar conectado' }).click();
  await expect(page.getByRole('button', { name: 'Activar demo sin código' })).toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: 'Activar demo sin código' }).click();
  await expect(page.getByText('Demo conectada · Sin IA activa')).toBeVisible();
  await expect(page.getByLabel('Código de acceso')).not.toBeVisible();
  await page.goto(`${site}/#cotizar=${invite}`);
  await expect(page.getByRole('heading', { name: 'Voltio Verde' })).toBeVisible();
  expect(calls).toEqual([
    { origin: publicApi, path: '/api/capabilities', auth: undefined, code: undefined },
    { origin: publicApi, path: '/api/invitation', auth: `Bearer ${invite}`, code: undefined },
  ]);
});

test('private Gemini requires explicit activation and routes the copied invitation without a code', async ({ page, context, browser }) => {
  const calls = await mockHosted(context);
  await page.goto(site + '/#demo');
  await page.getByRole('link', { name: 'Probar con Gemini (requiere código)' }).click();
  await expect(page.getByLabel('Código de acceso')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tu mensaje' })).toBeDisabled();
  expect(calls).toEqual([]);
  const activate = async (value: string) => {
    await page.getByLabel('Código de acceso').fill(value);
    await page.getByRole('button', { name: 'Activar demo', exact: true }).click();
  };
  await activate('x'.repeat(43));
  await expect(page.getByText('El código de acceso de la demo no es válido.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tu mensaje' })).toBeDisabled();
  expect(calls.map(({ origin, path }) => [origin, path])).toEqual([[geminiApi, '/api/capabilities']]);

  await activate(code);
  await expect(page.getByText('Demo privada · Gemini en Vertex AI')).toBeVisible();
  await page.getByRole('button', { name: 'Usar el ejemplo solar' }).click();
  await expect(page.getByText('Revisa y edita el borrador')).toBeVisible();
  expect(calls.some(call => call.path === '/api/agent/projects')).toBe(false);
  await page.getByRole('button', { name: 'Confirmar y guardar proyecto' }).click();
  await expect(page.locator('#project-status')).toHaveText('Guardado');
  const callsBeforeReload = calls.length;
  await page.reload();
  await expect(page.getByText('Demo privada · Requiere código')).toBeVisible();
  expect(calls).toHaveLength(callsBeforeReload);
  expect(await page.evaluate(value => Object.values(sessionStorage).includes(value), code)).toBe(false);
  await activate(code);
  await expect(page.locator('#project-status')).toHaveText('Guardado');
  await page.getByRole('button', { name: 'Aprobar invitación a Solar Loma' }).click();
  const link = page.getByRole('link', { name: 'Abrir enlace de Solar Loma en otra pestaña' });
  await expect(link).toHaveAttribute('href', `${site}/?demo=gemini#cotizar=${invite}`);
  expect(calls.every(call => call.origin === geminiApi)).toBe(true);
  expect(calls.filter(call => call.auth).every(call => call.code === undefined)).toBe(true);

  const fresh = await browser.newContext();
  try {
    const providerCalls = await mockHosted(fresh);
    const providerPage = await fresh.newPage();
    await providerPage.goto((await link.getAttribute('href'))!);
    await expect(providerPage.getByRole('heading', { name: 'Solar Loma' })).toBeVisible();
    await expect(providerPage.getByLabel('Código de acceso')).not.toBeVisible();
    expect(providerCalls).toEqual([{ origin: geminiApi, path: '/api/invitation', auth: `Bearer ${invite}`, code: undefined }]);
  } finally { await fresh.close(); }

  await page.getByRole('link', { name: 'Probar el flujo solar conectado' }).click();
  await page.getByRole('button', { name: 'Activar demo sin código' }).click();
  await expect(page.getByText('Demo conectada · Sin IA activa')).toBeVisible();
  await expect(page.locator('#project-status')).toHaveText('Sin iniciar');
  expect(calls.filter(call => call.origin === publicApi)).toEqual([
    { origin: publicApi, path: '/api/capabilities', auth: undefined, code: undefined },
  ]);
});

test('private activation fails closed when the API does not offer private Gemini', async ({ page, context }) => {
  const calls = await mockHosted(context, { gemini: false, publicDemo: false });
  await page.goto(site + '/?demo=gemini#demo');
  await page.getByLabel('Código de acceso').fill(code);
  await page.getByRole('button', { name: 'Activar demo', exact: true }).click();
  await expect(page.getByText(/Gemini no está disponible en esta demo privada/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tu mensaje' })).toBeDisabled();
  expect(calls.map(call => call.path)).toEqual(['/api/capabilities']);
});
