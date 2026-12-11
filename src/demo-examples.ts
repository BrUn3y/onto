import limpieza from '../docs/e2e-examples/limpieza.json';
import pintura from '../docs/e2e-examples/pintura.json';
import plomeria from '../docs/e2e-examples/plomeria.json';
import sitioWeb from '../docs/e2e-examples/sitio-web.json';
import solar from '../docs/e2e-examples/solar.json';
import type { Brief } from './workflow';

type Field = keyof Brief;
type Offer = {
  providerId: string;
  providerName: string;
  totalMxn: number;
  leadTime: { amount: number; unit: string; milestone: string };
  warranty: string;
  coversKeyRequirement: boolean;
  inclusions: string[];
  exclusions: string[];
};
type Scenario = {
  id: string;
  title: string;
  category: string;
  input: { initialMessage: string; followUpTopics: string[]; followUpMessage: string };
  draft: Brief;
  approvalEdit: { field: string; value: string };
  keyRequirement: string;
  offers: Offer[];
  expectedComparison: { takeaway: string };
};
type View = {
  selector: HTMLSelectElement;
  showScenario: (scenario: Scenario) => void;
  reset: HTMLButtonElement;
  chat: HTMLElement;
  suggestions: HTMLElement;
  review: HTMLElement;
  results: HTMLElement;
  write: (message: string, fromUser?: boolean) => void;
  showBrief: (brief: Partial<Brief>, stage: 'empty' | 'started' | 'review' | 'confirmed') => void;
  fields: ReadonlyArray<{ key: Field; label: string }>;
};

const timeUnits: Partial<Record<string, [string, string]>> = {
  hours: ['hora', 'horas'], days: ['día', 'días'], weeks: ['semana', 'semanas'],
};
const milestones: Partial<Record<string, string>> = { visit: 'Visita en', completion: 'Termina en', delivery: 'Entrega en' };
const questions: Partial<Record<string, string>> = {
  scope: '¿Qué debe incluir el trabajo?', location: '¿En qué zona o modalidad se hará?',
  timing: '¿En qué plazo lo necesitas?', budget: '¿Qué presupuesto tienes en mente?',
};
const scenarios: Scenario[] = [solar, plomeria, sitioWeb, limpieza, pintura];
const rotationKey = 'onto-last-guided-example';
const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

function useStorage<T>(run: (storage: Storage) => T): T | undefined {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try { return run(window[name]); } catch { /* The browser may block or limit storage. */ }
  }
}

function nextScenario() {
  return useStorage((storage) => {
    const last = storage.getItem(rotationKey);
    const next = scenarios[(scenarios.findIndex(({ id }) => id === last) + 1) % scenarios.length];
    storage.setItem(rotationKey, next.id);
    return next;
  }) ?? scenarios[Math.floor(Math.random() * scenarios.length)];
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}

function action(label: string, run: () => void, className = 'preview-button') {
  const button = node('button', label, className);
  button.type = 'button';
  button.addEventListener('click', run);
  return button;
}

function renderComparison(scenario: Scenario, approved: Brief, received: Offer[]) {
  const section = node('section', '', 'quote-comparison');
  const heading = node('h4', 'Comparación de cotizaciones simuladas');
  heading.tabIndex = -1;
  section.append(heading);
  if (!received.length) {
    section.append(node('p', 'Aún no hay cotizaciones. Aprueba una invitación y simula la respuesta.'));
    return section;
  }
  section.append(node('p', `Requisito del ejemplo: ${scenario.keyRequirement}.`));
  const list = node('ul');
  for (const offer of [...received].sort((a, b) => a.totalMxn - b.totalMxn)) {
    const { amount, unit, milestone } = offer.leadTime;
    const item = node('li', '', 'quote-card');
    item.append(
      node('strong', `${offer.providerName} · ${currency.format(offer.totalMxn)} MXN`),
      node('span', `${milestones[milestone] ?? 'Plazo:'} ${amount} ${timeUnits[unit]?.[amount === 1 ? 0 : 1] ?? unit}`),
      node('span', `Garantía: ${offer.warranty}`),
      node('span', `Requisito del ejemplo: ${offer.coversKeyRequirement ? 'incluido' : 'no incluido'}`),
      node('span', `Incluye: ${offer.inclusions.join('; ')}`),
      node('span', `Excluye: ${offer.exclusions.join('; ')}`),
    );
    list.append(item);
  }
  section.append(list);
  const { field, value } = scenario.approvalEdit;
  const matches = (Object.keys(scenario.draft) as Field[]).every((key) => approved[key] === (key === field ? value : scenario.draft[key]));
  if (!matches) {
    section.append(node('p', 'Estas ofertas tienen precios y alcances fijos. Revisa si aplican al resumen que confirmaste.', 'comparison-note'));
  } else if (received.length === scenario.offers.length) {
    section.append(node('p', scenario.expectedComparison.takeaway, 'comparison-note'));
  }
  return section;
}

function showInvitations(view: View, scenario: Scenario, approved: Brief) {
  const received: Offer[] = [];
  const heading = node('h4', 'Invitaciones a proveedores ficticios');
  heading.tabIndex = -1;
  const status = node('p');
  status.setAttribute('role', 'status');
  const refreshStatus = () => { status.textContent = `${received.length} de ${scenario.offers.length} cotizaciones recibidas.`; };
  refreshStatus();
  const list = node('ul', '', 'invitation-list');
  const comparison = node('div');
  const redrawComparison = () => comparison.replaceChildren(renderComparison(scenario, approved, received));
  for (const offer of scenario.offers) {
    const item = node('li');
    const providerStatus = node('span', 'Sin invitación');
    const approve = action('Aprobar invitación', () => {
      providerStatus.textContent = 'Invitación simulada · En espera';
      const reply = action('Simular respuesta y cotización', () => {
        if (received.includes(offer)) return;
        received.push(offer);
        providerStatus.textContent = 'Cotización recibida';
        reply.remove();
        redrawComparison();
        refreshStatus();
        (list.querySelector('button') ?? comparison.querySelector('h4'))?.focus();
      });
      reply.setAttribute('aria-label', `Simular respuesta y cotización de ${offer.providerName}`);
      approve.replaceWith(reply);
      reply.focus();
    });
    approve.setAttribute('aria-label', `Aprobar invitación para ${offer.providerName}`);
    item.append(node('strong', offer.providerName), providerStatus, approve);
    list.append(item);
  }
  redrawComparison();
  view.results.replaceChildren(heading, node('p', 'Aprueba cada invitación por separado. No se envían mensajes ni se contacta a negocios.'), status, list, comparison);
  heading.focus();
}

function reviewDraft(view: View, scenario: Scenario) {
  const form = node('form', '', 'brief-review');
  const group = node('fieldset');
  const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement>();
  const entries = node('div', '', 'brief-review-fields');
  for (const { key, label } of view.fields) {
    const field = node('label', label);
    const input = document.createElement(key === 'scope' ? 'textarea' : 'input');
    input.value = scenario.draft[key];
    input.required = true;
    input.maxLength = 480;
    input.addEventListener('input', () => input.setCustomValidity(''));
    inputs.set(key, input);
    field.append(input);
    entries.append(field);
  }
  const correction = inputs.get(scenario.approvalEdit.field);
  const apply = action('Aplicar corrección del ejemplo', () => {
    if (!correction) return;
    correction.value = scenario.approvalEdit.value;
    correction.setCustomValidity('');
    correction.focus();
  });
  const confirm = node('button', 'Confirmar resumen', 'preview-button');
  confirm.type = 'submit';
  const actions = node('div', '', 'guided-review-actions');
  actions.append(apply, confirm);
  group.append(node('legend', 'Revisa y edita el borrador'), entries, actions);
  form.append(group);
  view.review.replaceChildren(form);
  view.review.hidden = false;
  apply.focus();
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const approved = { ...scenario.draft };
    for (const { key } of view.fields) {
      const input = inputs.get(key)!;
      approved[key] = input.value.trim();
      if (!approved[key]) {
        input.setCustomValidity('Escribe un valor para continuar.');
        input.reportValidity();
        return;
      }
    }
    view.review.replaceChildren();
    view.review.hidden = true;
    view.showBrief(approved, 'confirmed');
    view.write('Confirmaste el resumen en esta simulación. Ahora puedes aprobar las invitaciones y ver qué ofrece cada proveedor.');
    showInvitations(view, scenario, approved);
  });
}

export function mountExampleDemo(view: View) {
  let scenario = nextScenario();
  function restart() {
    view.chat.replaceChildren();
    view.suggestions.replaceChildren();
    view.review.replaceChildren();
    view.review.hidden = true;
    view.results.replaceChildren();
    view.showBrief({}, 'empty');
    view.write('¡Hola! En esta simulación puedes recorrer un proyecto ficticio, desde el primer mensaje hasta comparar dos cotizaciones.');
    const start = action('Enviar mensaje de ejemplo', () => {
      view.write(scenario.input.initialMessage, true);
      view.showBrief({}, 'started');
      view.write(scenario.input.followUpTopics.map((topic) => questions[topic]).join(' '));
      const answer = action('Responder con los datos del ejemplo', () => {
        view.write(scenario.input.followUpMessage, true);
        view.write('Ya tengo un borrador. Puedes aplicar la corrección del ejemplo o editarlo antes de confirmar.');
        view.suggestions.replaceChildren();
        view.showBrief({}, 'review');
        reviewDraft(view, scenario);
      }, 'chip');
      view.suggestions.replaceChildren(answer);
      answer.focus();
    }, 'chip');
    view.suggestions.append(start);
    return start;
  }

  function showScenario() {
    view.selector.value = scenario.id;
    view.showScenario(scenario);
    restart();
  }

  for (const example of scenarios) view.selector.add(new Option(example.title.split(' · ')[0], example.id));
  view.selector.addEventListener('change', () => {
    const chosen = scenarios.find(({ id }) => id === view.selector.value);
    if (!chosen) return;
    scenario = chosen;
    useStorage((storage) => storage.setItem(rotationKey, chosen.id));
    showScenario();
  });
  view.reset.addEventListener('click', () => restart().focus());
  showScenario();
}
