import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import './style.css';
import { mountExampleDemo } from './demo-examples';
import {
  ApiError, connectedAvailable, draftWithGemini, errorText, forgetDemoCode, geminiConfigured,
  geminiConfiguredOnPages, hostedWorkflow, localWorkflow, openHostedWorkflow, openPublicWorkflow,
  privateGeminiSelected, ProjectWorkflow, publicWorkflow, startProviderPage,
  storedDemoCode, wasPublicDemoActive, workflowEnabled,
  type AgentTurn, type Brief,
} from './workflow';

type BriefField = keyof Brief;
type ResultView = 'providers' | 'quotes';

const fields: { key: BriefField; label: string; question: string; suggestions: string[] }[] = [
  { key: 'scope', label: 'Proyecto', question: '¡Hola! ¿Qué tienes en mente? Describe tu proyecto en una frase o prueba el ejemplo de paneles solares.', suggestions: ['Usar el ejemplo solar'] },
  { key: 'location', label: 'Zona', question: '¿Dónde se hará el proyecto? Con el municipio o la colonia basta. No necesitas dar tu dirección.', suggestions: ['Zapopan, Jalisco', 'Guadalajara, Jalisco'] },
  { key: 'timing', label: 'Plazo', question: '¿Cuándo te gustaría que empezara el trabajo?', suggestions: ['En el próximo mes', 'Fecha flexible'] },
  { key: 'budget', label: 'Presupuesto', question: '¿Tienes un presupuesto en mente? Puedes dar un monto aproximado o dejarlo por definir.', suggestions: ['Hasta $85,000 MXN', 'Presupuesto por definir'] },
];

const example = 'Quiero instalar paneles solares en mi casa e incluir el trámite con CFE.';
const heroArtwork: Partial<Record<string, { file: string; alt: string; project: string; area: string; icon: string }>> = {
  plomeria: { file: 'hero-plomeria.svg', alt: 'Ilustración de un lavabo y una fuga en la tubería', project: 'Fuga en un lavabo', area: 'Guadalajara', icon: 'i-drop' },
  'sitio-web': { file: 'hero-sitio-web.svg', alt: 'Ilustración de un sitio web en una computadora y un celular', project: 'Sitio para un negocio', area: 'Remoto', icon: 'i-screen' },
  limpieza: { file: 'hero-limpieza.svg', alt: 'Ilustración de un departamento vacío con un trapeador y una cubeta', project: 'Limpieza de departamento', area: 'Zapopan', icon: 'i-spark' },
  pintura: { file: 'hero-pintura.svg', alt: 'Ilustración de un rodillo y una cubeta de pintura frente a un muro', project: 'Pintura de interiores', area: 'Zapopan', icon: 'i-paint' },
};
const solarArtwork = { file: 'solar-home.webp', alt: 'Paneles solares en el techo de una casa con jardín', project: 'Paneles para una casa', area: 'Zapopan', icon: 'i-sun' };
const providers = [
  { name: 'Solar Loma', price: '$72,000 MXN', scope: '5 semanas · no incluye trámite con CFE' },
  { name: 'Voltio Verde', price: '$79,000 MXN', scope: '4 semanas · incluye trámite con CFE' },
  { name: 'Estudio Casa Solar', price: '$84,000 MXN', scope: '3 semanas · incluye trámite con CFE' },
];

function getElement<ElementType extends HTMLElement>(id: string): ElementType {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing demo element: ${id}`);
  return element as ElementType;
}

const chatLog = getElement('chat-log');
const suggestions = getElement('suggestions');
const composer = getElement<HTMLFormElement>('composer');
const messageInput = getElement<HTMLInputElement>('message');
const messageError = getElement('message-error');
const photoInput = getElement<HTMLInputElement>('photo');
const attachmentPreview = getElement('attachment-preview');
const attachmentImage = getElement<HTMLImageElement>('attachment-image');
const attachmentName = getElement('attachment-name');
const attachmentNotice = getElement('attachment-notice');
const briefList = getElement('brief');
const agentReview = getElement('agent-review');
const agentFeedback = getElement('agent-chat-status');
const projectStatus = getElement('project-status');
const projectTip = getElement('project-tip');
const results = getElement('preview-results');
const resetButton = getElement<HTMLButtonElement>('reset');
const workflow = new ProjectWorkflow(results);

const brief: Brief = { scope: '', location: '', timing: '', budget: '' };
const chatPhotos = new Set<string>();
let currentField = 0;
let selectedPhoto: string | undefined;
let useGemini = false;
let draftPending = false;
let conversationGeneration = 0;
const turns: AgentTurn[] = [];
const MAX_AGENT_TURNS = 15;

function bubble(text: string, fromUser = false, photoUrl?: string) {
  const message = document.createElement('div');
  message.className = fromUser ? 'bubble bubble-user' : 'bubble';
  const speaker = document.createElement('span');
  speaker.className = 'sr-only';
  speaker.textContent = fromUser ? 'Tú: ' : 'Onto: ';
  message.append(speaker, text);
  if (photoUrl) {
    const photo = document.createElement('img');
    photo.src = photoUrl;
    photo.alt = 'Foto del proyecto, visible solo en este dispositivo';
    message.append(photo);
  }
  chatLog.append(message);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function button(label: string, style: string, action: () => void) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = style;
  control.textContent = label;
  control.addEventListener('click', action);
  return control;
}

function renderBrief(values: Partial<Brief>) {
  const rows = fields.map(({ key, label }) => {
    const row = document.createElement('div');
    row.className = 'brief-row';
    const term = document.createElement('dt');
    term.textContent = label;
    const value = document.createElement('dd');
    value.textContent = values[key] || 'Por definir';
    if (!values[key]) value.dataset.empty = '';
    row.append(term, value);
    return row;
  });
  briefList.replaceChildren(...rows);
}

function updateBrief() {
  renderBrief(brief);
  projectStatus.textContent = workflow.hasLoadedProject ? 'Guardado'
    : currentField === 0 ? 'Sin iniciar' : currentField < fields.length ? 'En curso' : 'Borrador listo';
  projectTip.hidden = currentField >= fields.length;
}

function canShowCatalog() {
  return /\b(?:solar(?:es)?|fotovoltaic[oa]s?|photovoltaic)\b/i.test(brief.scope) && /\b(?:zapopan|guadalajara)\b/i.test(brief.location);
}

function showResults(view: ResultView) {
  const heading = document.createElement('h4');
  heading.textContent = view === 'providers' ? 'Proveedores ficticios' : 'Comparación de cotizaciones de ejemplo';
  const list = document.createElement('ul');
  for (const provider of providers) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    name.textContent = view === 'providers' ? provider.name : `${provider.name} · ${provider.price}`;
    detail.textContent = view === 'providers' ? 'Energía solar residencial · Zona metropolitana de Guadalajara' : provider.scope;
    item.append(name, detail);
    list.append(item);
  }
  const note = document.createElement('p');
  note.textContent = view === 'providers'
    ? 'La demo no contacta a estos proveedores.'
    : 'Solar Loma ofrece el precio más bajo, pero no incluye el trámite con CFE.';
  const next = button(view === 'providers' ? 'Comparar cotizaciones de ejemplo' : 'Volver a los proveedores', 'preview-button', () => {
    showResults(view === 'providers' ? 'quotes' : 'providers');
    results.querySelector('button')?.focus();
  });
  results.replaceChildren(heading, list, note, next);
}

function takePhoto() {
  const photo = selectedPhoto;
  selectedPhoto = undefined;
  photoInput.value = '';
  attachmentImage.removeAttribute('src');
  attachmentName.textContent = '';
  attachmentPreview.hidden = true;
  attachmentNotice.hidden = true;
  attachmentNotice.textContent = '';
  return photo;
}

function lockComposer(locked: boolean) {
  composer.querySelectorAll('input, button').forEach((control) => { control.toggleAttribute('disabled', locked); });
}

function showPrompt() {
  const current = fields[currentField];
  if (!current) {
    const hasCatalog = canShowCatalog();
    suggestions.replaceChildren();
    if (workflow.hasLoadedProject) {
      bubble('Recuperé tu proyecto guardado. En el resumen puedes revisar las cotizaciones o preparar un mensaje de WhatsApp.');
    } else if (hasCatalog && workflowEnabled) {
      bubble('Revisa el resumen. Si está correcto, guárdalo para invitar a un proveedor ficticio. Si quieres cambiarlo, reinicia la demo.');
      const save = button('Confirmar y guardar proyecto', 'chip', async () => {
        if (await workflow.save({ ...brief }, save)) {
          showWhatsAppHint();
          suggestions.replaceChildren();
          updateBrief();
          results.querySelector<HTMLElement>('#workflow-heading')?.focus();
        }
      });
      suggestions.append(save);
    } else if (hasCatalog) {
      bubble('Tu borrador está listo. Puedes ver proveedores y cotizaciones de ejemplo sin contactar a nadie.');
      suggestions.append(button('Ver proveedores de ejemplo', 'chip', () => {
        showResults('providers');
        results.querySelector('button')?.focus();
      }));
    } else {
      bubble('Tu borrador está listo. La demo solo tiene proveedores de ejemplo para instalaciones solares en Guadalajara y Zapopan. Reiníciala para probar ese caso.');
    }
    messageInput.value = '';
    messageInput.placeholder = 'Borrador listo. Reinicia para probar de nuevo.';
    lockComposer(true);
    return;
  }
  bubble(current.question);
  messageInput.placeholder = currentField === 0 ? 'Describe tu proyecto…' : 'Escribe tu respuesta…';
  suggestions.replaceChildren(...current.suggestions.map((suggestion) => button(suggestion, 'chip', () => {
    submitAnswer(currentField === 0 ? example : suggestion);
    if (currentField < fields.length) messageInput.focus();
    else if (suggestions.firstElementChild instanceof HTMLElement) suggestions.firstElementChild.focus();
    else getElement('reset').focus();
  })));
}

function setMessageError(visible: boolean) {
  messageError.hidden = !visible;
  if (visible) messageInput.setAttribute('aria-invalid', 'true');
  else messageInput.removeAttribute('aria-invalid');
}

function submitAnswer(input: string) {
  const current = fields[currentField];
  const answer = input.trim();
  if (!current || !answer) return;
  setMessageError(false);
  const photo = takePhoto();
  if (photo) chatPhotos.add(photo);
  brief[current.key] = answer;
  bubble(answer, true, photo);
  messageInput.value = '';
  currentField += 1;
  updateBrief();
  showPrompt();
}

function showAgentIntro() {
  bubble('¡Hola! Describe tu proyecto solar con datos de ejemplo. Puedo ayudarte a aclarar los detalles y preparar un borrador.');
  messageInput.placeholder = 'Describe tu proyecto…';
  suggestions.replaceChildren(button('Usar el ejemplo solar', 'chip', () => {
    void submitWithGemini(`${example} La instalación sería en Zapopan.`);
  }));
}

async function submitWithGemini(text: string) {
  if (draftPending || currentField >= fields.length || turns.length >= MAX_AGENT_TURNS) return;
  const generation = conversationGeneration;
  const input: AgentTurn = { role: 'user', text };
  draftPending = true;
  suggestions.replaceChildren();
  setMessageError(false);
  lockComposer(true);
  agentFeedback.textContent = 'Consultando a Gemini…';
  let keepLocked = false;
  try {
    const reply = await draftWithGemini([...turns, input]);
    if (conversationGeneration !== generation) return;
    turns.push(input, { role: 'assistant', text: reply.message });
    const photo = takePhoto();
    if (photo) chatPhotos.add(photo);
    messageInput.value = '';
    bubble(text, true, photo);
    bubble(reply.message);
    currentField = reply.brief ? fields.length : 1;
    updateBrief();
    agentFeedback.textContent = '';
    if (reply.brief) {
      keepLocked = true;
      messageInput.placeholder = 'Revisa el borrador para continuar.';
      showAgentReview(reply.brief);
    } else if (turns.length >= MAX_AGENT_TURNS) {
      keepLocked = true;
      agentFeedback.textContent = 'Esta conversación llegó al límite de la demo. Reinicia y describe el proyecto, la zona, el plazo y el presupuesto en un solo mensaje.';
    } else messageInput.placeholder = 'Escribe tu respuesta…';
  } catch (error) {
    if (conversationGeneration !== generation) return;
    messageInput.value = text;
    agentFeedback.textContent = errorText(error);
  } finally {
    if (conversationGeneration === generation) {
      draftPending = false;
      if (!keepLocked) {
        lockComposer(false);
        messageInput.focus();
      }
    }
  }
}

function showWhatsAppHint() {
  bubble('Si no puedo contactar a tu proveedor, usa «Preparar WhatsApp» en el resumen. Podrás revisar el mensaje con los datos del proyecto, elegir el contacto y enviarlo tú.');
}

function showAgentReview(draft: Brief) {
  const form = document.createElement('form');
  form.className = 'brief-review';
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Revisa y edita el borrador';
  const entries = document.createElement('div');
  entries.className = 'brief-review-fields';
  for (const { key, label } of fields) {
    const field = document.createElement('label');
    const input = document.createElement(key === 'scope' ? 'textarea' : 'input');
    field.textContent = label;
    input.name = key;
    input.required = true;
    input.maxLength = 480;
    input.value = draft[key];
    field.append(input);
    entries.append(field);
  }
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'preview-button';
  save.textContent = 'Confirmar y guardar proyecto';
  group.append(legend, entries, save);
  form.append(group);
  agentReview.replaceChildren(form);
  agentReview.hidden = false;
  briefList.hidden = true;
  form.querySelector<HTMLElement>('textarea')?.focus();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (group.disabled) return;
    const data = new FormData(form);
    const approved = Object.fromEntries(fields.map(({ key }) => [key, String(data.get(key) ?? '').trim()])) as Brief;
    group.disabled = true;
    resetButton.disabled = true;
    save.textContent = 'Guardando con ADK…';
    try {
      if (await workflow.save(approved, save, true)) {
        showWhatsAppHint();
        Object.assign(brief, approved);
        agentReview.replaceChildren();
        agentReview.hidden = true;
        briefList.hidden = false;
        updateBrief();
        results.querySelector<HTMLElement>('#workflow-heading')?.focus();
      }
    } finally {
      group.disabled = false;
      resetButton.disabled = false;
      save.textContent = 'Confirmar y guardar proyecto';
    }
  });
}

function restart(clearSaved = true) {
  if (clearSaved) workflow.reset();
  conversationGeneration++;
  draftPending = false;
  turns.length = 0;
  agentFeedback.textContent = '';
  agentReview.replaceChildren();
  agentReview.hidden = true;
  briefList.hidden = false;
  const unusedPhoto = takePhoto();
  if (unusedPhoto) URL.revokeObjectURL(unusedPhoto);
  for (const photo of chatPhotos) URL.revokeObjectURL(photo);
  chatPhotos.clear();
  currentField = 0;
  fields.forEach(({ key }) => { brief[key] = ''; });
  chatLog.replaceChildren();
  results.replaceChildren();
  messageInput.value = '';
  setMessageError(false);
  lockComposer(false);
  updateBrief();
  if (useGemini) showAgentIntro();
  else showPrompt();
}

photoInput.addEventListener('change', () => {
  const photo = photoInput.files?.[0];
  if (!photo) return;
  const oldPhoto = takePhoto();
  if (oldPhoto) URL.revokeObjectURL(oldPhoto);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 8 * 1024 * 1024 || photo.size === 0) {
    attachmentNotice.hidden = false;
    attachmentNotice.textContent = 'Elige una foto JPG, PNG o WebP de hasta 8 MB.';
    return;
  }
  selectedPhoto = URL.createObjectURL(photo);
  attachmentImage.src = selectedPhoto;
  attachmentName.textContent = photo.name;
  attachmentPreview.hidden = false;
});

getElement('remove-photo').addEventListener('click', () => {
  const photo = takePhoto();
  if (photo) URL.revokeObjectURL(photo);
  photoInput.focus();
});

composer.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!messageInput.value.trim()) {
    setMessageError(true);
    messageInput.focus();
    return;
  }
  if (useGemini) {
    void submitWithGemini(messageInput.value.trim());
    return;
  }
  submitAnswer(messageInput.value);
  if (currentField < fields.length) messageInput.focus();
  else if (suggestions.firstElementChild instanceof HTMLElement) suggestions.firstElementChild.focus();
  else getElement('reset').focus();
});

messageInput.addEventListener('input', () => { setMessageError(false); });

async function restoreProject() {
  resetButton.disabled = true;
  lockComposer(true);
  suggestions.replaceChildren();
  chatLog.replaceChildren();
  bubble('Abriendo el proyecto guardado…');
  try {
    const saved = await workflow.restore();
    if (saved) {
      Object.assign(brief, saved);
      currentField = fields.length;
      chatLog.replaceChildren();
      updateBrief();
      showPrompt();
    } else if (workflow.hasSavedProject) {
      bubble('Por ahora no pudimos abrir el proyecto. Intenta de nuevo o reinicia para empezar otro.');
      suggestions.append(button('Volver a abrir mi proyecto', 'chip', () => void restoreProject()));
    } else {
      restart(false);
      bubble('El proyecto anterior ya no está disponible. Puedes iniciar uno nuevo.');
    }
  } finally {
    resetButton.disabled = false;
  }
}

async function initWorkflow(gemini: boolean) {
  workflow.activate();
  useGemini = gemini;
  const mode = privateGeminiSelected ? 'Demo privada' : hostedWorkflow ? 'Demo conectada' : 'Demo local';
  getElement('demo-mode').textContent = `${mode} · ${useGemini ? 'Gemini en Vertex AI' : 'Sin IA activa'}`;
  getElement('demo-privacy').textContent = useGemini
    ? 'Usa solo datos de ejemplo: el resumen se guarda en el servidor y el texto se envía a Gemini en Vertex AI. Las fotos no se envían ni se analizan.'
    : publicWorkflow
      ? 'Usa solo datos de ejemplo. Los proyectos y enlaces de esta demo vencen en 24 horas. Las fotos se quedan en este dispositivo.'
      : 'Usa datos de ejemplo. El resumen se guarda en el servidor; tus fotos se quedan en este dispositivo.';
  if (useGemini) {
    getElement('gemini-provider').setAttribute('data-configured', '');
    getElement('gemini-status').textContent = 'Configurado';
  }
  resetButton.disabled = false;
  if (workflow.hasSavedProject) await restoreProject();
  else restart(false);
}

async function initLocalWorkflow() {
  resetButton.disabled = true;
  lockComposer(true);
  suggestions.replaceChildren();
  await initWorkflow(await geminiConfigured().catch(() => false));
}

function initHostedAccess() {
  const panel = getElement<HTMLDetailsElement>('hosted-access');
  const form = getElement<HTMLFormElement>('hosted-access-form');
  const input = getElement<HTMLInputElement>('demo-code');
  const publicControls = getElement('public-access-controls');
  const publicButton = getElement<HTMLButtonElement>('public-access-button');
  const activate = publicWorkflow ? publicButton : form.querySelector<HTMLButtonElement>('button')!;
  const status = getElement('hosted-access-status');
  form.hidden = publicWorkflow;
  publicControls.hidden = !publicWorkflow;
  panel.open = publicWorkflow || privateGeminiSelected;
  panel.hidden = false;
  if (privateGeminiSelected) {
    panel.querySelector('summary')!.textContent = 'Activar la demo privada con Gemini';
    getElement('hosted-code-info').textContent = 'Usa el código privado y solo datos de ejemplo. Al usar el chat, el texto se enviará a Gemini en Vertex AI. Las fotos no se envían ni se analizan.';
    getElement('demo-mode').textContent = 'Demo privada · Requiere código';
    getElement('gemini-status').textContent = 'Requiere código';
    chatLog.replaceChildren();
    bubble('Activa Gemini con el código privado para iniciar la conversación.');
    suggestions.replaceChildren();
    lockComposer(true);
    resetButton.disabled = true;
  }

  async function connect(code: string, userSubmitted = false) {
    if (activate.disabled) return;
    activate.disabled = true;
    status.textContent = 'Conectando con el servidor…';
    let gemini: boolean;
    try {
      gemini = await (publicWorkflow ? openPublicWorkflow() : openHostedWorkflow(code));
    } catch (error) {
      if (!publicWorkflow && error instanceof ApiError && error.status === 401) forgetDemoCode();
      status.textContent = publicWorkflow
        ? 'No pudimos activar la demo sin código. Puedes reintentar o seguir usando la vista previa.'
        : errorText(error);
      panel.open = true;
      activate.disabled = false;
      return;
    }
    input.value = '';
    panel.hidden = true;
    await initWorkflow(gemini);
    if (userSubmitted && !workflow.hasLoadedProject) messageInput.focus();
  }

  if (publicWorkflow) {
    publicButton.addEventListener('click', () => void connect('', true));
    if (wasPublicDemoActive()) void connect('');
  } else {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void connect(input.value, true);
    });
    const stored = storedDemoCode();
    if (stored) void connect(stored);
  }
}

function modeLink(id: string, mode?: string) {
  const url = new URL(location.href);
  if (mode) url.searchParams.set('demo', mode);
  else url.searchParams.delete('demo');
  url.hash = 'demo';
  const link = getElement<HTMLAnchorElement>(id);
  link.href = url.href;
  link.hidden = false;
}

function showHeroExample(category: string, label: string, offerCount?: number) {
  const artwork = heroArtwork[category] ?? solarArtwork;
  const image = getElement<HTMLImageElement>('hero-image');
  image.src = `${import.meta.env.BASE_URL}assets/${artwork.file}`;
  image.alt = artwork.alt;
  image.hidden = false;
  getElement('hero-example').classList.toggle('hero-illustrated', artwork !== solarArtwork);
  document.getElementById('hero-example-icon')?.setAttribute('href', `#${artwork.icon}`);
  getElement('hero-category').textContent = label;
  getElement('hero-project').textContent = artwork.project;
  getElement('hero-project-details').textContent = offerCount === undefined
    ? `Ejemplo solar · ${artwork.area}` : `${offerCount} cotizaciones de ejemplo · ${artwork.area}`;
}

function initCustomerDemo() {
  const requestedMode = new URLSearchParams(location.search).get('demo');
  const useGeminiDemo = privateGeminiSelected && geminiConfiguredOnPages;
  const useConnected = connectedAvailable && (requestedMode === 'connected' || requestedMode === 'vertex');
  const useSolarPreview = !localWorkflow && requestedMode === 'solar';
  if (connectedAvailable && !useConnected) modeLink('open-connected-demo', 'connected');
  if (geminiConfiguredOnPages && !useGeminiDemo) modeLink('open-gemini-demo', 'gemini');
  if (!localWorkflow && !useSolarPreview && !useConnected && !useGeminiDemo) modeLink('open-solar-preview', 'solar');

  if (useConnected || useSolarPreview || useGeminiDemo) {
    modeLink('back-to-examples');
    getElement('demo-description').textContent = 'Planea una instalación solar para tu casa. Esta modalidad admite tus propios mensajes con datos ficticios.';
    showHeroExample('solar', 'Energía solar');
    resetButton.addEventListener('click', () => {
      restart();
      messageInput.focus();
    });
    restart(false);
    if (useConnected && localWorkflow) void initLocalWorkflow();
    else if ((useConnected || useGeminiDemo) && hostedWorkflow) initHostedAccess();
    return;
  }

  getElement('example-options').hidden = false;
  composer.closest('.workspace')?.classList.add('workspace-guided');
  composer.hidden = true;
  getElement('demo-mode').textContent = 'Simulación guiada · Sin IA activa';
  getElement('demo-privacy').textContent = 'Todo es ficticio. No se envían datos ni se guardan proyectos; al recargar empieza otro ejemplo.';
  const stages = { empty: 'Sin iniciar', started: 'En curso', review: 'Borrador listo', confirmed: 'Confirmado' };
  mountExampleDemo({
    selector: getElement<HTMLSelectElement>('example-select'),
    reset: resetButton, chat: chatLog, suggestions, review: agentReview, results, write: bubble, fields,
    showScenario({ title, category, offers }) {
      showHeroExample(category, title.split(' · ')[0], offers.length);
      getElement('example-title').textContent = title;
    },
    showBrief(values, stage) {
      renderBrief(values);
      briefList.hidden = stage === 'review';
      projectStatus.textContent = stages[stage];
      projectTip.hidden = stage === 'review' || stage === 'confirmed';
    },
  });
}

const providerHash = () => location.hash.startsWith('#cotizar=') ? location.hash.slice(9) : null;
const token = providerHash();
window.addEventListener('hashchange', () => { if (token !== providerHash()) location.reload(); });
if (token !== null) {
  document.querySelectorAll<HTMLElement>('.skip-link, .site-header, #main, .site-footer').forEach((node) => { node.hidden = true; });
  const page = getElement('provider-page');
  page.hidden = false;
  startProviderPage(page, token);
} else {
  initCustomerDemo();
  const storeDialog = getElement<HTMLDialogElement>('store-dialog');
  const storeMessage = getElement('store-dialog-message');
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-store-notice]')) {
    button.addEventListener('click', () => {
      storeMessage.textContent = button.dataset.storeNotice ?? '';
      storeDialog.showModal();
    });
  }
}
