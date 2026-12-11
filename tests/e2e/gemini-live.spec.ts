import { expect, test } from '@playwright/test';

const approvedBudget = 'Hasta $82,000 MXN';
const draftPath = '/api/agent/draft';
const savePath = '/api/agent/projects';

test('Gemini drafts a solar project, ADK saves the approval, and two quotes survive reload', {
  tag: '@live-gemini',
}, async ({ page, context }) => {
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') writes.push(new URL(request.url()).pathname);
  });

  await page.goto('/?demo=connected#demo');
  await expect(page.locator('#demo-mode')).toHaveText('Demo local · Gemini en Vertex AI');
  const status = page.locator('#project-status');
  const message = page.getByRole('textbox', { name: 'Tu mensaje' });
  const send = page.getByRole('button', { name: 'Enviar mensaje', exact: true });
  const confirm = page.getByRole('button', { name: 'Confirmar y guardar proyecto' });
  const budget = page.getByLabel('Presupuesto', { exact: true });
  const chat = page.getByRole('log');

  async function sendToGemini(text: string) {
    await message.fill(text);
    const [response] = await Promise.all([
      page.waitForResponse((reply) => new URL(reply.url()).pathname === draftPath, { timeout: 42_000 }),
      send.click(),
    ]);
    expect(response.status(), 'Live Vertex AI draft response').toBe(200);
    const reply = await response.json();
    await expect(chat).toContainText(reply.message);
    return reply;
  }

  await test.step('Ask Gemini a follow-up and review the completed brief', async () => {
    const first = await sendToGemini('Quiero instalar paneles solares en una casa de Zapopan e incluir el trámite con CFE.');
    expect(first.brief).toBeNull();
    expect(first.message).toMatch(/plazo|presupuesto|cuándo|cuánto|fecha|tiempo/i);
    await expect(confirm).toHaveCount(0);

    const second = await sendToGemini('Me gustaría que se instalaran dentro de un mes. Mi presupuesto máximo es de $85,000 MXN.');
    expect(second.brief).not.toBeNull();
    await expect(status).toHaveText('Borrador listo');
    await expect(page.getByLabel('Proyecto', { exact: true })).toHaveValue(/solar/i);
    await expect(page.getByLabel('Proyecto', { exact: true })).toHaveValue(/CFE/i);
    await expect(page.getByLabel('Zona', { exact: true })).toHaveValue(/Zapopan/i);
    await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue(/mes|30 d[ií]as/i);
    await expect(budget).toHaveValue(/85[,.\s]?000/);
  });

  await test.step('Edit the budget and save only after explicit approval via ADK', async () => {
    await budget.fill(approvedBudget);
    await expect(confirm).toBeEnabled();
    await expect(page.getByRole('button', { name: /Aprobar invitación/ })).toHaveCount(0);
    expect(writes).toEqual([draftPath, draftPath]);
    const [saved] = await Promise.all([
      page.waitForResponse((reply) => new URL(reply.url()).pathname === savePath, { timeout: 42_000 }),
      confirm.click(),
    ]);
    expect(saved.status(), 'ADK tool save response').toBe(201);
    expect(saved.request().postDataJSON()).toMatchObject({ approved: true, brief: { budget: approvedBudget } });
    await expect(page.getByText('Proyecto guardado con ADK.', { exact: false })).toBeVisible();
    await expect(status).toHaveText('Guardado');
    expect(writes).toEqual([draftPath, draftPath, savePath]);
    await page.reload();
    await expect(status).toHaveText('Guardado');
    await expect(page.locator('#brief')).toContainText(approvedBudget);
  });

  const quotes = page.locator('.quote-card');
  const providerNames = ['Voltio Verde', 'Solar Loma'];
  for (const [index, name] of providerNames.entries()) {
    await test.step(`Submit a fictional quote as ${name}`, async () => {
      await page.getByRole('button', { name: `Aprobar invitación a ${name}` }).click();
      const invitation = context.waitForEvent('response', {
        predicate: (reply) => new URL(reply.url()).pathname === '/api/invitation',
      });
      const popup = page.waitForEvent('popup');
      await page.getByRole('link', { name: `Abrir enlace de ${name} en otra pestaña` }).click();
      const provider = await popup;
      // The provider endpoint exposes no customer brief or contact details.
      expect(await (await invitation).json()).toEqual({ providerName: name, status: 'pending' });
      await expect(provider.getByRole('heading', { name })).toBeVisible();
      await provider.getByRole('button', { name: 'Aceptar invitación' }).click();
      await provider.getByRole('button', { name: 'Llenar con un ejemplo' }).click();
      await provider.getByRole('button', { name: 'Enviar cotización' }).click();
      const registered = provider.getByText('Tu cotización quedó registrada.', { exact: false });
      await expect(registered).toBeVisible();
      await provider.reload();
      await expect(registered).toBeVisible();
      await expect(provider.getByRole('button', { name: 'Enviar cotización' })).toHaveCount(0);
      await provider.close();
      await page.bringToFront();
      await expect(quotes).toHaveCount(index + 1, { timeout: 8_000 });
    });
  }

  async function expectComparison() {
    await expect(quotes.nth(0)).toContainText('Solar Loma · $72,000 MXN');
    await expect(quotes.nth(1)).toContainText('Voltio Verde · $79,000 MXN');
    await expect(quotes.nth(1)).toContainText('Incluye trámite con CFE');
    await expect(page.locator('.comparison-note')).toContainText('no incluye el trámite con CFE');
  }

  await test.step('Verify automatic comparison and SQLite persistence after reload', async () => {
    await expectComparison();
    await page.reload();
    await expect(status).toHaveText('Guardado');
    await expect(page.locator('#brief')).toContainText(approvedBudget);
    await expect(quotes).toHaveCount(2);
    await expectComparison();
  });
});
