import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import './style.css';
import { ProjectWorkflow, startProviderPage, workflowEnabled, type Brief } from './workflow';

type BriefField = keyof Brief;
type ResultView = 'providers' | 'quotes';

const fields: { key: BriefField; label: string; question: string; suggestions: string[] }[] = [
  { key: 'scope', label: 'Proyecto', question: '¡Hola! ¿Qué tienes en mente? Describe tu proyecto en una frase o prueba el ejemplo de paneles solares.', suggestions: ['Usar el ejemplo solar'] },
  { key: 'location', label: 'Zona', question: '¿Dónde se hará el proyecto? Con el municipio o la colonia basta. No necesitas dar tu dirección.', suggestions: ['Zapopan, Jalisco', 'Guadalajara, Jalisco'] },
  { key: 'timing', label: 'Plazo', question: '¿Cuándo te gustaría que empezara el trabajo?', suggestions: ['En el próximo mes', 'Fecha flexible'] },
  { key: 'budget', label: 'Presupuesto', question: '¿Tienes un presupuesto en mente? Puedes dar un monto aproximado o dejarlo por definir.', suggestions: ['Hasta $85,000 MXN', 'Presupuesto por definir'] },
];

const example = 'Quiero instalar paneles solares en mi casa e incluir el trámite con CFE.';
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
const projectStatus = getElement('project-status');
const projectTip = getElement('project-tip');
const results = getElement('preview-results');
const resetButton = getElement<HTMLButtonElement>('reset');
const workflow = new ProjectWorkflow(results);

const brief: Brief = { scope: '', location: '', timing: '', budget: '' };
const chatPhotos = new Set<string>();
let currentField = 0;
let selectedPhoto: string | undefined;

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

function updateBrief() {
  const rows = fields.map(({ key, label }) => {
    const row = document.createElement('div');
    row.className = 'brief-row';
    const term = document.createElement('dt');
    term.textContent = label;
    const value = document.createElement('dd');
    value.textContent = brief[key] || 'Por definir';
    if (!brief[key]) value.dataset.empty = '';
    row.append(term, value);
    return row;
  });
  briefList.replaceChildren(...rows);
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

function showPrompt() {
  const current = fields[currentField];
  if (!current) {
    const hasCatalog = canShowCatalog();
    suggestions.replaceChildren();
    if (workflow.hasLoadedProject) {
      bubble('Recuperé tu proyecto guardado. Puedes revisar las invitaciones y cotizaciones en el resumen.');
    } else if (hasCatalog && workflowEnabled) {
      bubble('Revisa el resumen. Si está correcto, guárdalo para invitar a un proveedor ficticio. Si quieres cambiarlo, reinicia la demo.');
      const save = button('Confirmar y guardar proyecto', 'chip', async () => {
        if (await workflow.save({ ...brief }, save)) {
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
    composer.querySelectorAll('input, button').forEach((control) => { control.setAttribute('disabled', ''); });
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

function restart(clearSaved = true) {
  if (clearSaved) workflow.reset();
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
  composer.querySelectorAll('input, button').forEach((control) => { control.removeAttribute('disabled'); });
  updateBrief();
  showPrompt();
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
  submitAnswer(messageInput.value);
  if (currentField < fields.length) messageInput.focus();
  else if (suggestions.firstElementChild instanceof HTMLElement) suggestions.firstElementChild.focus();
  else getElement('reset').focus();
});

messageInput.addEventListener('input', () => { setMessageError(false); });

resetButton.addEventListener('click', () => {
  restart();
  messageInput.focus();
});

async function restoreProject() {
  resetButton.disabled = true;
  composer.querySelectorAll('input, button').forEach((control) => { control.setAttribute('disabled', ''); });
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

const providerHash = () => location.hash.startsWith('#cotizar=') ? location.hash.slice(9) : null;
const token = providerHash();
window.addEventListener('hashchange', () => { if (token !== providerHash()) location.reload(); });
if (token !== null) {
  document.querySelectorAll<HTMLElement>('.skip-link, .site-header, #main, .site-footer').forEach((node) => { node.hidden = true; });
  const page = getElement('provider-page');
  page.hidden = false;
  startProviderPage(page, token);
} else {
  restart(false);
  if (workflowEnabled) {
    getElement('demo-mode').textContent = 'Demo local · Sin IA activa';
    getElement('demo-privacy').textContent = 'Usa datos de ejemplo. El resumen se guarda en el servidor local; tus fotos se quedan en este dispositivo.';
    if (workflow.hasSavedProject) void restoreProject();
  }
}
