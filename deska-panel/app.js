import { demoQuotes } from './fixtures.mjs';
import { compareQuotes } from './compare.mjs';
import { DEFAULT_REQUIRES_CFE, readPreference, savePreference } from './preferences.mjs';

const switchInput = document.querySelector('#requires-cfe');
const reset = document.querySelector('#reset');
const list = document.querySelector('#quotes');
const note = document.querySelector('#comparison-note');
const count = document.querySelector('#quote-count');
const persistence = document.querySelector('#persistence-status');
const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
let storage;
let writeQueue = Promise.resolve();
let writeRevision = 0;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function money(totalMxn) {
  return `${currency.format(totalMxn)} MXN`;
}

function quoteCard(quote) {
  const item = node('li', 'quote');
  const heading = node('div', 'quote-heading');
  heading.append(node('h3', '', quote.name), node('strong', 'price', money(quote.totalMxn)));
  const details = node('div', 'quote-details');
  details.append(
    node('span', quote.includesCfe ? 'coverage included' : 'coverage', quote.includesCfe ? 'Incluye trámite CFE' : 'Sin trámite CFE'),
    node('span', 'terms', `${quote.weeks} ${quote.weeks === 1 ? 'semana' : 'semanas'} · Garantía: ${quote.warranty}`),
  );
  if (!quote.meetsRequirement) details.append(node('span', 'requirement-failed', 'No cumple este requisito'));
  item.append(heading, details, node('p', 'exclusions', `Excluye: ${quote.excludes}.`));
  return item;
}

function render() {
  const { sorted, lowestOverall, lowestEligible } = compareQuotes(demoQuotes, switchInput.checked);
  list.replaceChildren(...sorted.map(quoteCard));
  count.textContent = `${sorted.length} ofertas · Por precio`;
  note.replaceChildren();
  const [lowest] = lowestOverall;
  const [eligible] = lowestEligible;
  if (!lowest) {
    note.textContent = 'No hay cotizaciones para comparar.';
  } else if (switchInput.checked && !eligible) {
    note.textContent = 'Ninguna oferta incluye el trámite con CFE.';
  } else if (switchInput.checked && !lowestOverall.some(({ meetsRequirement }) => meetsRequirement)) {
    const intro = lowestOverall.length === 1
      ? `${lowest.name} cobra menos, pero no incluye el trámite con CFE.`
      : 'Las ofertas de menor precio no incluyen el trámite con CFE.';
    const difference = money(eligible.totalMxn - lowest.totalMxn);
    const match = lowestEligible.length === 1
      ? `${eligible.name} es la opción más económica que sí lo incluye: ${difference} más.`
      : `Hay un empate entre las ofertas más económicas que sí lo incluyen: ${difference} más.`;
    note.append(node('strong', '', intro), ` ${match}`);
  } else {
    const qualifier = switchInput.checked ? ' que incluye el trámite con CFE' : '';
    note.textContent = lowestEligible.length === 1
      ? `${eligible.name} tiene el menor precio${qualifier}: ${money(eligible.totalMxn)}. Revisa qué excluye antes de decidir.`
      : `Hay un empate en el menor precio${qualifier}: ${money(eligible.totalMxn)}.`;
  }
}

function showStatus(message) {
  persistence.textContent = message;
  persistence.hidden = !message;
}

async function duringStartup(operation) {
  let timer;
  try {
    return await Promise.race([
      operation(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Deska did not respond')), 2500); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function updatePreference() {
  render();
  if (!storage) return;
  const value = switchInput.checked;
  const revision = ++writeRevision;
  writeQueue = writeQueue.then(async () => {
    try {
      await savePreference(storage, value);
      if (revision === writeRevision) showStatus('');
    } catch {
      if (revision === writeRevision) showStatus('No se pudo guardar la preferencia. Puedes seguir comparando.');
    }
  });
}

render();
switchInput.addEventListener('change', updatePreference);
reset.addEventListener('click', () => {
  switchInput.checked = DEFAULT_REQUIRES_CFE;
  updatePreference();
});

try {
  if (window.deska && window.parent !== window) {
    await duringStartup(() => window.deska.ready());
    storage = window.deska.storage;
    switchInput.checked = await duringStartup(() => readPreference(storage));
  } else {
    showStatus('Vista previa: la preferencia solo se guarda al abrir el panel en Deska.');
  }
} catch {
  showStatus('No se pudo cargar la preferencia. Se muestra el ejemplo original.');
} finally {
  render();
  switchInput.disabled = false;
  reset.disabled = false;
}
