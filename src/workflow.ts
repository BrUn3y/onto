import { reviewWhatsAppMessage } from './whatsapp';

export type Brief = Record<'scope' | 'location' | 'timing' | 'budget', string>;
export type AgentTurn = { role: 'user' | 'assistant'; text: string };
type DraftReply = { message: string; brief: Brief | null };

type Quote = {
  totalMxn: number;
  weeks: number;
  warranty: string;
  includesCfe: boolean;
  exclusions: string;
};
type InviteStatus = 'pending' | 'accepted' | 'declined' | 'quoted';
type Invitation = { providerName: string; status: InviteStatus };
type Provider = {
  id: string;
  name: string;
  status: InviteStatus | 'uninvited' | 'expired';
  inviteToken: string | null;
  quote: Quote | null;
};
type Project = { brief: Brief; providers: Provider[] };

export const localWorkflow = import.meta.env.MODE === 'workflow';
const connectedOrigin = (import.meta.env.VITE_ONTO_API_ORIGIN as string | undefined)?.trim().replace(/\/$/, '') ?? '';
const geminiOrigin = (import.meta.env.VITE_ONTO_GEMINI_API_ORIGIN as string | undefined)?.trim().replace(/\/$/, '') ?? '';
export const geminiConfiguredOnPages = !localWorkflow && Boolean(geminiOrigin);
export const connectedAvailable = localWorkflow || Boolean(connectedOrigin);
export const privateGeminiSelected = !localWorkflow && new URLSearchParams(location.search).get('demo') === 'gemini';
const apiOrigin = localWorkflow ? '' : privateGeminiSelected ? geminiOrigin : connectedOrigin;
export const hostedWorkflow = Boolean(apiOrigin);
export const publicWorkflow = !privateGeminiSelected && hostedWorkflow && import.meta.env.VITE_ONTO_PUBLIC_DEMO === '1';
export let workflowEnabled = localWorkflow;
const storageKey = privateGeminiSelected ? `onto-gemini-project-key:${apiOrigin}`
  : publicWorkflow ? `onto-public-project-key:${apiOrigin}`
  : hostedWorkflow ? `onto-project-key:${apiOrigin}` : 'onto-local-project-key';
const accessKey = `onto-demo-access:${apiOrigin}`;
const publicAccessKey = `onto-public-demo-active:${apiOrigin}`;
let demoCode = '';

export function wasPublicDemoActive() {
  try { return sessionStorage.getItem(publicAccessKey) === '1'; } catch { return false; }
}

export async function openPublicWorkflow() {
  const capabilities = await api<{ gemini?: boolean; publicDemo?: boolean } | null>('capabilities');
  if (capabilities?.publicDemo !== true || capabilities.gemini !== false) {
    throw new Error('La demo sin código no está disponible. Puedes seguir usando la vista previa.');
  }
  workflowEnabled = true;
  try { sessionStorage.setItem(publicAccessKey, '1'); } catch { /* Keep the workflow active for this page. */ }
  return false;
}

export function storedDemoCode() {
  // The private Gemini code is held in memory. A fresh load needs explicit activation.
  if (privateGeminiSelected) return '';
  try { return sessionStorage.getItem(accessKey) ?? ''; } catch { return ''; }
}

export function forgetDemoCode() {
  if (privateGeminiSelected) return;
  try { sessionStorage.removeItem(accessKey); } catch { /* Storage can be blocked. */ }
}

export async function openHostedWorkflow(code: string) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(code)) throw new Error('Revisa el código de acceso de la demo.');
  const capabilities = await api<{ gemini?: boolean; publicDemo?: boolean } | null>('capabilities', 'GET', undefined, undefined, 8000, code);
  if (privateGeminiSelected && (capabilities?.gemini !== true || capabilities.publicDemo === true)) {
    throw new Error('Gemini no está disponible en esta demo privada. Puedes volver a los ejemplos guiados.');
  }
  if (typeof capabilities?.gemini !== 'boolean') throw new Error('El servidor no respondió como se esperaba.');
  demoCode = code;
  workflowEnabled = true;
  if (!privateGeminiSelected) {
    try { sessionStorage.setItem(accessKey, code); } catch { /* Keep the code in memory for this page. */ }
  }
  return capabilities.gemini === true;
}
const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const statusLabel: Record<Provider['status'], string> = {
  uninvited: 'Sin invitación', pending: 'En espera', accepted: 'Aceptada',
  declined: 'Rechazada', quoted: 'Cotización recibida', expired: 'Enlace vencido',
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function api<T>(path: string, method = 'GET', key?: string, data?: unknown, timeout = 8000, code = demoCode): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (key) headers.set('Authorization', `Bearer ${key}`);
  if (!key && code) headers.set('X-Onto-Demo-Key', code);
  if (data !== undefined) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${apiOrigin}/api/${path}`, {
      method, headers, body: data === undefined ? undefined : JSON.stringify(data),
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new Error('No se pudo conectar al servidor de cotizaciones. Intenta de nuevo.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('El servidor de cotizaciones no está disponible.');
  }
  const result = await response.json();
  if (!response.ok) {
    throw new ApiError(response.status, typeof result.detail === 'string' ? result.detail : 'No se pudo completar la acción.');
  }
  return result as T;
}

export async function geminiConfigured() {
  const capabilities = await api<{ gemini: boolean }>('capabilities', 'GET', undefined, undefined, 2000);
  return capabilities.gemini === true;
}

export function draftWithGemini(turns: AgentTurn[]) {
  return api<DraftReply>('agent/draft', 'POST', undefined, { turns }, 40000);
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la acción.';
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(text: string, run: (control: HTMLButtonElement) => void, className = 'preview-button') {
  const control = element('button', text, className);
  control.type = 'button';
  control.addEventListener('click', () => run(control));
  return control;
}

function inviteUrl(token: string) {
  const url = new URL(location.pathname, location.origin);
  if (privateGeminiSelected) url.searchParams.set('demo', 'gemini');
  url.hash = `cotizar=${token}`;
  return url.href;
}

function renderComparison(providers: Provider[]) {
  const section = element('section', '', 'quote-comparison');
  section.append(element('h4', 'Comparación de cotizaciones recibidas'));
  const offers = providers.flatMap(({ name, quote }) => quote ? [{ name, quote }] : [])
    .sort((a, b) => a.quote.totalMxn - b.quote.totalMxn);
  if (!offers.length) {
    section.append(element('p', 'Aún no hay cotizaciones. Abre un enlace de proveedor para enviar una.'));
    return section;
  }
  const list = element('ul');
  for (const { name, quote } of offers) {
    const item = element('li', '', 'quote-card');
    item.append(
      element('strong', `${name} · ${currency.format(quote.totalMxn)} MXN`),
      element('span', `Plazo: ${quote.weeks} ${quote.weeks === 1 ? 'semana' : 'semanas'} · Garantía: ${quote.warranty}`),
      element('span', quote.includesCfe ? 'Incluye trámite con CFE' : 'No incluye trámite con CFE'),
      element('span', `Exclusiones: ${quote.exclusions}`),
    );
    list.append(item);
  }
  section.append(list);
  const [first, second] = offers;
  if (second && first.quote.totalMxn < second.quote.totalMxn && !first.quote.includesCfe) {
    section.append(element('p', `${first.name} tiene el precio más bajo, pero no incluye el trámite con CFE.`, 'comparison-note'));
  }
  return section;
}

export class ProjectWorkflow {
  private key: string | null = null;
  private project: Project | null = null;
  private pending = false;
  private quietPending = false;
  private generation = 0;
  private view = element('div');
  private feedback = element('p', '', 'workflow-feedback');

  constructor(private container: HTMLElement) {
    this.feedback.setAttribute('role', 'status');
  }

  activate() {
    try { this.key = localStorage.getItem(storageKey); } catch { /* Storage can be blocked. */ }
    window.addEventListener('focus', () => void this.sync());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.sync(); });
    window.setInterval(() => {
      if (!document.hidden && this.project?.providers.some(({ status }) => status === 'pending' || status === 'accepted')) {
        void this.sync();
      }
    }, 3000);
  }

  get hasSavedProject() { return Boolean(this.key); }
  get hasLoadedProject() { return Boolean(this.project); }

  reset() {
    this.generation++;
    this.pending = false;
    this.project = null;
    this.key = null;
    this.view.replaceChildren();
    this.feedback.textContent = '';
    this.container.replaceChildren();
    if (workflowEnabled) {
      try { localStorage.removeItem(storageKey); } catch { /* Storage can be blocked. */ }
    }
  }

  async restore(): Promise<Brief | undefined> {
    if (!this.key) return;
    await this.perform(async (current) => {
      try {
        const project = await api<Project>('project', 'GET', this.key!);
        if (current()) this.render(project);
      } catch (error) {
        if (current() && error instanceof ApiError && [401, 404].includes(error.status)) this.reset();
        throw error;
      }
    });
    return this.project?.brief;
  }

  async save(brief: Brief, control: HTMLButtonElement, useAgent = false) {
    await this.perform(async (current) => {
      type Saved = { projectKey: string; project: Project };
      const result = useAgent
        ? await api<Saved>('agent/projects', 'POST', undefined, { approved: true, brief }, 40000)
        : await api<Saved>('projects', 'POST', undefined, brief);
      if (!current()) return;
      this.key = result.projectKey;
      let message = useAgent ? 'Proyecto guardado con ADK. Ya puedes aprobar una invitación.'
        : 'Proyecto guardado. Ya puedes aprobar una invitación.';
      try { localStorage.setItem(storageKey, this.key); }
      catch { message = 'Proyecto guardado, pero el navegador no puede recordar tu acceso al recargar.'; }
      this.render(result.project);
      this.feedback.textContent = message;
    }, control);
    return this.hasLoadedProject;
  }

  private async perform(run: (current: () => boolean) => Promise<void>, control?: HTMLButtonElement) {
    if (this.pending) return;
    const generation = this.generation;
    const current = () => generation === this.generation;
    this.pending = true;
    if (!this.feedback.isConnected) this.container.replaceChildren(this.view, this.feedback);
    this.feedback.textContent = '';
    if (control) control.disabled = true;
    try { await run(current); }
    catch (error) { if (current()) this.feedback.textContent = errorText(error); }
    finally {
      if (current()) this.pending = false;
      if (control) control.disabled = false;
    }
  }

  private update(project: Project) {
    if (JSON.stringify(project) === JSON.stringify(this.project)) return false;
    this.render(project);
    this.feedback.textContent = 'Se actualizaron las invitaciones y cotizaciones.';
    return true;
  }

  private async refresh(control: HTMLButtonElement) {
    await this.perform(async (current) => {
      const project = await api<Project>('project', 'GET', this.key!);
      if (!current()) return;
      if (this.update(project)) this.view.querySelector<HTMLButtonElement>('.refresh-quotes')?.focus();
      else this.feedback.textContent = 'No hay cambios todavía.';
    }, control);
  }

  private async sync() {
    const { project, key } = this;
    if (!project || !key || this.pending || this.quietPending) return;
    this.quietPending = true;
    try {
      const updated = await api<Project>('project', 'GET', key);
      // A background read must not overwrite a newer invitation or a reset.
      if (!this.pending && this.project === project) this.update(updated);
    } catch { /* The manual refresh control reports connection errors. */ }
    finally { this.quietPending = false; }
  }

  private async invite(id: string, control: HTMLButtonElement) {
    await this.perform(async (current) => {
      const project = await api<Project>(`project/invitations/${id}`, 'POST', this.key!);
      if (!current()) return;
      this.render(project);
      this.feedback.textContent = 'Invitación creada en la demo. No se envió ningún mensaje.';
      this.view.querySelector<HTMLAnchorElement>(`#open-${id}`)?.focus();
    }, control);
  }

  private render(project: Project) {
    this.project = project;
    const heading = element('h4', 'Proveedores ficticios');
    heading.id = 'workflow-heading';
    heading.tabIndex = -1;
    const intro = element('p', 'Aprueba una invitación y abre el enlace en otra pestaña para actuar como proveedor. No se contacta a nadie.');
    const list = element('ul', '', 'invitation-list');
    for (const provider of project.providers) {
      const item = element('li');
      item.append(element('strong', provider.name), element('span', statusLabel[provider.status]));
      if (provider.status === 'uninvited') {
        const button = action('Aprobar invitación', (control) => void this.invite(provider.id, control));
        button.setAttribute('aria-label', `Aprobar invitación a ${provider.name}`);
        item.append(button);
      } else if (provider.inviteToken) {
        const link = element('a', 'Abrir enlace del proveedor ↗', 'workflow-link');
        link.id = `open-${provider.id}`;
        link.href = inviteUrl(provider.inviteToken);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `Abrir enlace de ${provider.name} en otra pestaña`);
        item.append(link);
      }
      list.append(item);
    }
    const whatsapp = element('section', '', 'whatsapp-fallback');
    const prepare = action('Preparar WhatsApp', () => {
      reviewWhatsAppMessage(project.brief, () => this.view.querySelector<HTMLButtonElement>('.prepare-whatsapp')?.focus());
    }, 'preview-button prepare-whatsapp');
    prepare.setAttribute('aria-haspopup', 'dialog');
    whatsapp.append(
      element('h4', '¿Tu proveedor no está registrado en Onto?'),
      element('p', 'Revisa la solicitud de cotización y envíala tú por WhatsApp al contacto que elijas.'),
      prepare,
    );
    this.view.replaceChildren(heading, intro, list, whatsapp, renderComparison(project.providers),
      action('Actualizar cotizaciones', (control) => void this.refresh(control), 'preview-button refresh-quotes'));
  }
}

export function startProviderPage(page: HTMLElement, token: string) {
  const title = page.querySelector<HTMLHeadingElement>('h1')!;
  const content = page.querySelector<HTMLElement>('#provider-content')!;
  const feedback = page.querySelector<HTMLElement>('#provider-feedback')!;
  document.title = 'Invitación de cotización — Onto';
  let pending = false;

  async function request(task: () => Promise<Invitation>, moveFocus = false) {
    if (pending) return;
    pending = true;
    feedback.textContent = '';
    const controls = content.querySelectorAll('button, input, textarea, select');
    controls.forEach((control) => control.setAttribute('disabled', ''));
    try {
      render(await task());
      if (moveFocus) (content.querySelector<HTMLElement>('form input') ?? title).focus();
    } catch (error) {
      feedback.textContent = errorText(error);
      if (error instanceof ApiError && [401, 404, 410].includes(error.status)) content.replaceChildren();
      else if (!controls.length || (error instanceof ApiError && error.status === 409)) {
        content.replaceChildren(action('Volver a cargar la invitación', load, 'button button-outline'));
      }
    } finally {
      pending = false;
      controls.forEach((control) => control.removeAttribute('disabled'));
    }
  }

  function load() { void request(() => api<Invitation>('invitation', 'GET', token)); }

  function render(invite: Invitation) {
    title.textContent = invite.providerName;
    const status = element('p', statusLabel[invite.status], 'provider-status');
    content.replaceChildren(status);
    if (invite.status === 'quoted') {
      content.append(element('p', 'Tu cotización quedó registrada. El cliente ya puede verla en la comparación.'));
    } else if (invite.status === 'declined') {
      content.append(element('p', 'Rechazaste esta invitación. El cliente verá el estado actualizado.'));
    } else if (invite.status === 'pending') {
      const actions = element('div', '', 'provider-actions');
      actions.append(
        action('Aceptar invitación', () => void request(() => api('invitation/accept', 'POST', token), true), 'button button-primary'),
        action('Rechazar invitación', () => void request(() => api('invitation/decline', 'POST', token), true), 'button button-outline'),
      );
      content.append(element('p', 'Acepta la invitación para cotizar una instalación solar residencial de ejemplo.'), actions);
    } else {
      content.append(
        element('p', 'Indica si tu oferta incluye el trámite con CFE, que se solicita en este ejemplo.'),
        quoteForm(invite.providerName, (quote) => void request(() => api('invitation/quote', 'POST', token, quote), true)),
      );
    }
  }

  if (!hostedWorkflow && !localWorkflow) feedback.textContent = 'Los enlaces para cotizar solo están disponibles en la demo conectada a un servidor.';
  else if (!/^[A-Za-z0-9_-]{43}$/.test(token)) feedback.textContent = 'El enlace de invitación no es válido.';
  else {
    content.append(element('p', 'Abriendo la invitación…'));
    load();
  }
}

function quoteForm(provider: string, submit: (quote: Quote) => void) {
  const form = element('form', '', 'quote-form');
  // Static markup only; provider and quote text are never interpolated into HTML.
  form.innerHTML = `
    <label>Precio total (MXN)<input name="price" type="number" min="1" max="10000000" step="1" required></label>
    <label>Plazo (semanas)<input name="weeks" type="number" min="1" max="104" step="1" required></label>
    <label>Garantía<input name="warranty" maxlength="120" required></label>
    <label>Trámite con CFE<select name="cfe" required><option value="">Selecciona una opción</option><option value="yes">Incluido</option><option value="no">No incluido</option></select></label>
    <label class="quote-wide">Exclusiones<textarea name="exclusions" rows="3" maxlength="480" required placeholder="Escribe «Ninguna» si no hay exclusiones."></textarea></label>
    <div class="provider-actions quote-wide"><button type="submit" class="button button-primary">Enviar cotización</button></div>`;
  const field = (name: string) => form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
  const example = action('Llenar con un ejemplo', () => {
    const isLowPrice = provider === 'Solar Loma';
    field('price').value = isLowPrice ? '72000' : provider === 'Voltio Verde' ? '79000' : '84000';
    field('weeks').value = isLowPrice ? '5' : provider === 'Voltio Verde' ? '4' : '3';
    field('warranty').value = '2 años en instalación';
    field('cfe').value = isLowPrice ? 'no' : 'yes';
    field('exclusions').value = isLowPrice ? 'Gestión y trámite con CFE.' : 'No incluye adecuaciones al techo.';
    field('price').focus();
  }, 'button button-outline');
  form.querySelector('.provider-actions')!.append(example);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit({
      totalMxn: Number(field('price').value), weeks: Number(field('weeks').value),
      warranty: field('warranty').value.trim(), includesCfe: field('cfe').value === 'yes',
      exclusions: field('exclusions').value.trim(),
    });
  });
  return form;
}
