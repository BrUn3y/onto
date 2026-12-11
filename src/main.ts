import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import './style.css';

type BriefField = 'scope' | 'location' | 'timing' | 'budget';
type Brief = Record<BriefField, string>;
type ResultView = 'providers' | 'quotes';

const fields: { key: BriefField; label: string; question: string; suggestions: string[] }[] = [
  { key: 'scope', label: 'Project', question: 'Hi! What are you working on? Describe your project in a sentence, or try the home solar example.', suggestions: ['Try the solar example'] },
  { key: 'location', label: 'Area', question: 'Where is the project? A city or neighborhood is enough. No street address needed.', suggestions: ['Zapopan, Jalisco', 'Guadalajara, Jalisco'] },
  { key: 'timing', label: 'Timing', question: 'When would you like the work to start?', suggestions: ['Within a month', 'Flexible timing'] },
  { key: 'budget', label: 'Budget', question: 'Do you have a budget in mind? A rough amount is enough, or you can leave it open.', suggestions: ['Up to MX$85,000', 'Budget not set'] },
];

const example = 'Install solar panels at home, including the utility paperwork.';
const providers = [
  { name: 'Solar Loma', price: 'MX$72,000', scope: '5 weeks · utility paperwork excluded' },
  { name: 'Verde Volt', price: 'MX$79,000', scope: '4 weeks · utility paperwork included' },
  { name: 'Casa Solar Studio', price: 'MX$84,000', scope: '3 weeks · utility paperwork included' },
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
const photoInput = getElement<HTMLInputElement>('photo');
const attachmentPreview = getElement('attachment-preview');
const attachmentImage = getElement<HTMLImageElement>('attachment-image');
const attachmentName = getElement('attachment-name');
const attachmentNotice = getElement('attachment-notice');
const briefList = getElement('brief');
const projectStatus = getElement('project-status');
const projectTip = getElement('project-tip');
const results = getElement('preview-results');

const brief: Brief = { scope: '', location: '', timing: '', budget: '' };
const chatPhotos = new Set<string>();
let currentField = 0;
let selectedPhoto: string | undefined;

function bubble(text: string, fromUser = false, photoUrl?: string) {
  const message = document.createElement('div');
  message.className = fromUser ? 'bubble bubble-user' : 'bubble';
  const speaker = document.createElement('span');
  speaker.className = 'sr-only';
  speaker.textContent = fromUser ? 'You: ' : 'Onto: ';
  message.append(speaker, text);
  if (photoUrl) {
    const photo = document.createElement('img');
    photo.src = photoUrl;
    photo.alt = 'Project photo, shown locally';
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
    value.textContent = brief[key] || 'Not set';
    if (!brief[key]) value.dataset.empty = '';
    row.append(term, value);
    return row;
  });
  briefList.replaceChildren(...rows);
  projectStatus.textContent = currentField === 0 ? 'Not started' : currentField < fields.length ? 'In progress' : 'Draft ready';
  projectTip.hidden = currentField >= fields.length;
}

function canShowCatalog() {
  return /\b(solar|panels|photovoltaic)\b/i.test(brief.scope) && /\b(zapopan|guadalajara)\b/i.test(brief.location);
}

function showResults(view: ResultView) {
  const heading = document.createElement('h4');
  heading.textContent = view === 'providers' ? 'Fictional demo providers' : 'Sample quote comparison';
  const list = document.createElement('ul');
  for (const provider of providers) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    name.textContent = view === 'providers' ? provider.name : `${provider.name} · ${provider.price}`;
    detail.textContent = view === 'providers' ? 'Home solar · Guadalajara metro' : provider.scope;
    item.append(name, detail);
    list.append(item);
  }
  const note = document.createElement('p');
  note.textContent = view === 'providers'
    ? 'These examples were not contacted.'
    : 'Solar Loma is cheapest, but utility paperwork is not included.';
  const next = button(view === 'providers' ? 'Compare sample quotes' : 'Back to sample providers', 'preview-button', () => {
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
    bubble(hasCatalog
      ? 'Your draft is ready. This preview can show sample provider matches and quotes without contacting anyone.'
      : 'Your draft is ready. This preview only has sample providers for home solar in Guadalajara and Zapopan. Restart the demo to try that example.');
    suggestions.replaceChildren();
    if (hasCatalog) {
      suggestions.append(button('Show sample providers', 'chip', () => {
        showResults('providers');
        results.querySelector('button')?.focus();
      }));
    }
    messageInput.value = '';
    messageInput.placeholder = 'Brief complete. Restart to try again.';
    composer.querySelectorAll('input, button').forEach((control) => { control.setAttribute('disabled', ''); });
    return;
  }
  bubble(current.question);
  messageInput.placeholder = currentField === 0 ? 'Describe your project…' : `Enter ${current.label.toLowerCase()}…`;
  suggestions.replaceChildren(...current.suggestions.map((suggestion) => button(suggestion, 'chip', () => {
    submitAnswer(currentField === 0 ? example : suggestion);
    if (currentField < fields.length) messageInput.focus();
    else if (suggestions.firstElementChild instanceof HTMLElement) suggestions.firstElementChild.focus();
    else getElement('reset').focus();
  })));
}

function submitAnswer(input: string) {
  const current = fields[currentField];
  const answer = input.trim();
  if (!current || !answer) return;
  const photo = takePhoto();
  if (photo) chatPhotos.add(photo);
  brief[current.key] = answer;
  bubble(answer, true, photo);
  messageInput.value = '';
  currentField += 1;
  updateBrief();
  showPrompt();
}

function restart() {
  const unusedPhoto = takePhoto();
  if (unusedPhoto) URL.revokeObjectURL(unusedPhoto);
  for (const photo of chatPhotos) URL.revokeObjectURL(photo);
  chatPhotos.clear();
  currentField = 0;
  fields.forEach(({ key }) => { brief[key] = ''; });
  chatLog.replaceChildren();
  results.replaceChildren();
  messageInput.value = '';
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
    attachmentNotice.textContent = 'Choose a JPG, PNG, or WebP photo up to 8 MB.';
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
    messageInput.value = '';
    messageInput.reportValidity();
    return;
  }
  submitAnswer(messageInput.value);
  if (currentField < fields.length) messageInput.focus();
  else if (suggestions.firstElementChild instanceof HTMLElement) suggestions.firstElementChild.focus();
  else getElement('reset').focus();
});

getElement('reset').addEventListener('click', () => {
  restart();
  messageInput.focus();
});

restart();
