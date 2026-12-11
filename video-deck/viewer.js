const slides = [
  {
    title: 'Portada', file: '01-portada.html', duration: 12,
    voice: '¿Vas a poner paneles solares? La idea de Onto es simple: tú dices qué necesitas y el agente se encarga de conseguir opciones. Tú eliges.',
    shot: 'Abre con el logo y la casa. Cambia de lámina al terminar «Tú eliges».',
  },
  {
    title: 'El problema', file: '02-problema.html', duration: 16,
    voice: 'Mira estas dos cotizaciones. En las dos te instalan los paneles, pero solo una incluye el trámite con la CFE. Si nada más ves el precio, ese detalle se te puede ir.',
    shot: 'Muestra las dos hojas. Lleva la atención a «Sin trámite con CFE» y después a «Con trámite con CFE».',
  },
  {
    title: 'La propuesta', file: '03-propuesta.html', duration: 16,
    voice: 'Tú le cuentas a Onto qué necesitas. El agente busca proveedores de tu zona, revisa su información, pide cotizaciones por ti y las pone lado a lado. No tienes que andar buscando ni escribiéndole a cada quien. Tú eliges.',
    shot: 'Recorre las tres tarjetas. La del centro muestra todo lo que haría el agente. El rótulo aclara que la demo usa proveedores ficticios.',
  },
  {
    title: 'La demo solar', file: '04-demo.html', duration: 26,
    voice: 'Por ejemplo, quiero poner paneles en mi casa, en Zapopan. Me gustaría empezar el próximo mes, y puedo gastar hasta ochenta y cinco mil pesos. Ah, y necesito que incluyan el trámite con la CFE. El agente deja todo eso en el resumen. Así sabe qué pedirle a cada proveedor, sin que tú tengas que explicar lo mismo varias veces.',
    shot: 'La lámina ilustra el caso solar. Hay dos clips aparte: la demo grabada con Gemini y ADK, y la prueba local sin IA con una imagen que solo se ve en el chat.',
  },
  {
    title: 'Comparación de cotizaciones', short: 'Comparación', file: '05-cotizaciones.html', duration: 26,
    voice: 'Solar Loma cobra setenta y dos mil pesos. Es la más barata, pero deja fuera el trámite con la CFE. Voltio Verde cobra setenta y nueve mil y sí lo incluye. Estudio Casa Solar cobra ochenta y cuatro mil: sale un poco más caro, incluye el trámite y termina una semana antes que Voltio Verde. Con eso ya puedes decidir si te conviene pagar más para terminar antes.',
    shot: 'Destaca primero $72,000 y «No incluido». Después, recorre las dos opciones que sí incluyen el trámite. Usa la tabla de ejemplo; los clips se reproducen por separado.',
  },
  {
    title: 'Cierre', file: '06-cierre.html', duration: 14,
    voice: 'Tú dices qué necesitas y eliges la oferta que más te convenga. Onto se encarga de lo demás. Escanea el código y pruébalo con proveedores y cotizaciones de ejemplo.',
    shot: 'Cierra con el beneficio del agente y «Try now». Mantén el QR visible hasta el último cuadro: abre la demo pública con cotizaciones de ejemplo.',
  },
];

const byId = (id) => document.getElementById(id);
const pad = (number) => String(number).padStart(2, '0');
const stage = byId('stage');
const frame = byId('slide');
const full = byId('full');
const tools = byId('stage-tools');
const exit = byId('exit');
const presentPlay = byId('present-play');
const playback = byId('playback');
const narration = byId('narration');
const voiceToggle = byId('voice-toggle');
const progress = byId('progress');
const playTime = byId('play-time');
const prev = byId('prev');
const next = byId('next');
const demoEntries = byId('demo-entries');
const marks = slides.reduce((list, { duration }) => [...list, list.at(-1) + duration], [0]);
const total = marks.at(-1);
const timestamp = (seconds) => `${Math.floor(seconds / 60)}:${pad(Math.floor(seconds % 60))}`;
progress.max = total;
let current = -1;
let cue = 0;
let ready = false;
let readyTimeout;
let playing = false;
let frozen = false;
let finished = false;
let elapsed = 0;
let start = null;
let raf;
let voiceAvailable = true;
let voiceLoaded = false;

const controls = slides.map(({ title, short }, index) => {
  const item = document.createElement('li');
  const control = document.createElement('button');
  const number = document.createElement('small');
  const label = document.createElement('span');
  control.type = 'button';
  number.textContent = pad(index + 1);
  label.textContent = short || title;
  control.append(number, label);
  control.addEventListener('click', () => show(index));
  item.append(control);
  byId('sequence').append(item);
  return control;
});

function show(index, { syncUrl = true, replay = false } = {}) {
  if (!slides[index] || (index === current && !replay)) return;
  stopClock();
  clearTimeout(readyTimeout);
  current = index;
  ready = frozen = finished = false;
  elapsed = 0;
  const key = String(++cue);
  const item = slides[index];
  stage.classList.add('loading-scene');
  const scene = `${item.file}?motion=1&v=4`;
  frame.src = `${scene}&cue=${key}`;
  readyTimeout = setTimeout(() => unlockScene(key), 1800);
  frame.title = `Lámina ${pad(index + 1)} · ${item.title}`;
  byId('open').href = scene;
  byId('counter').textContent = `${pad(index + 1)} / ${pad(slides.length)}`;
  byId('time').textContent = `${timestamp(marks[index])} – ${timestamp(marks[index + 1])}`;
  byId('notes-title').textContent = item.title;
  byId('voice').textContent = item.voice;
  byId('shot').textContent = item.shot;
  prev.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  controls.forEach((control, i) => {
    if (i === index) control.setAttribute('aria-current', 'step');
    else control.removeAttribute('aria-current');
  });
  if (syncUrl) history.replaceState(null, '', `#${pad(index + 1)}`);
  renderTransport();
  renderProgress();
}

function restore() {
  const index = Number(location.hash.slice(1)) - 1;
  show(slides[index] ? index : 0, { syncUrl: false });
}

function renderProgress() {
  const position = (marks[current] ?? 0) + elapsed;
  const label = `${timestamp(position)} / ${timestamp(total)}`;
  progress.value = position;
  if (playTime.textContent !== label) playTime.textContent = label;
}

function renderTransport() {
  const playLabel = voiceAvailable && !narration.muted ? 'Reproducir con voz' : 'Reproducir';
  const label = playing ? 'Pausar' : frozen ? 'Continuar' : finished ? 'Repetir' : playLabel;
  byId('play-label').textContent = label;
  presentPlay.textContent = label;
  byId('play-icon').firstElementChild.setAttribute('d', playing ? 'M9 5v14m6-14v14' : 'm9 5 11 7-11 7z');
}

function updateSceneClock() {
  frame.contentWindow?.postMessage({ type: 'onto-scene-clock', key: String(cue), paused: frozen }, '*');
}

function unlockScene(key) {
  if (key !== String(cue)) return;
  clearTimeout(readyTimeout);
  ready = true;
  stage.classList.remove('loading-scene');
  updateSceneClock();
  startClock();
}

function toggleNarration() {
  if (!voiceAvailable) return;
  narration.muted = !narration.muted;
  voiceToggle.setAttribute('aria-pressed', String(!narration.muted));
  byId('voice-waves').toggleAttribute('hidden', narration.muted);
  byId('voice-cross').toggleAttribute('hidden', !narration.muted);
  renderTransport();
}

function useSilentClock() {
  if (!voiceAvailable) return;
  voiceAvailable = false;
  narration.pause();
  voiceToggle.disabled = true;
  voiceToggle.setAttribute('aria-pressed', 'false');
  byId('voice-waves').setAttribute('hidden', '');
  byId('voice-cross').removeAttribute('hidden');
  const status = byId('voice-status');
  status.hidden = false;
  status.textContent = 'No se pudo reproducir la narración. Las láminas siguen disponibles sin audio.';
  if (start !== null) start = performance.now() - elapsed * 1000;
  renderTransport();
}

async function loadNarration() {
  try {
    if (location.protocol === 'file:') {
      narration.src = narration.dataset.src;
    } else {
      // A local blob keeps scene seeking available on servers without HTTP byte ranges.
      const response = await fetch(narration.dataset.src);
      if (!response.ok) throw new Error('Narration request failed');
      narration.src = URL.createObjectURL(await response.blob());
    }
  } catch {
    useSilentClock();
  } finally {
    voiceLoaded = true;
    startClock();
  }
}

function startClock() {
  if (!ready || !playing || start !== null || (voiceAvailable && !voiceLoaded)) return;
  const anchor = start = performance.now() - elapsed * 1000;
  if (voiceAvailable) {
    narration.currentTime = marks[current] + elapsed;
    narration.play().catch(() => { if (start === anchor) useSilentClock(); });
  }
  raf = requestAnimationFrame(tick);
}

function stopClock() {
  cancelAnimationFrame(raf);
  start = null;
  narration.pause();
}

function sceneElapsed(now) {
  const position = narration.ended ? total : narration.currentTime;
  const seconds = voiceAvailable ? position - marks[current] : (now - start) / 1000;
  return Math.max(0, Math.min(slides[current].duration, seconds));
}

function tick(now) {
  advance(now);
  if (playing && start !== null) raf = requestAnimationFrame(tick);
}

function advance(now) {
  if (!playing || start === null) return;
  elapsed = sceneElapsed(now);
  renderProgress();
  if (elapsed < slides[current].duration) return;
  if (current < slides.length - 1) {
    show(current + 1);
  } else {
    stopClock();
    playing = false;
    finished = true;
    renderTransport();
  }
}

function togglePlayback() {
  if (playing) {
    if (start !== null) elapsed = sceneElapsed(performance.now());
    stopClock();
    playing = false;
    frozen = true;
    updateSceneClock();
    renderProgress();
  } else {
    playing = true;
    if (frozen) {
      frozen = false;
      updateSceneClock();
      startClock();
    } else {
      show(finished ? 0 : current, { replay: true });
    }
  }
  renderTransport();
}

function dismissPresentation() {
  if (!stage.classList.contains('presenting')) return;
  stage.classList.remove('presenting');
  document.body.classList.remove('presenting');
  tools.hidden = true;
  full.focus({ preventScroll: true });
  if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
}

function toggleFullscreen() {
  if (stage.classList.contains('presenting')) { dismissPresentation(); return; }
  stage.classList.add('presenting');
  document.body.classList.add('presenting');
  tools.hidden = false;
  stage.focus({ preventScroll: true });
  if (document.fullscreenEnabled && navigator.userActivation?.isActive && stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
}

window.addEventListener('message', (event) => {
  if (event.source === frame.contentWindow && event.data?.type === 'onto-scene-ready') unlockScene(event.data.key);
});
prev.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));
playback.addEventListener('click', togglePlayback);
presentPlay.addEventListener('click', togglePlayback);
voiceToggle.addEventListener('click', toggleNarration);
narration.addEventListener('error', useSilentClock);
// Background tabs can suspend animation frames while audio continues to play.
narration.addEventListener('timeupdate', () => { if (document.hidden && voiceAvailable) advance(performance.now()); });
byId('restart').addEventListener('click', () => show(0, { replay: true }));
full.addEventListener('click', toggleFullscreen);
exit.addEventListener('click', dismissPresentation);
if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
  demoEntries.hidden = false;
  for (const button of demoEntries.querySelectorAll('[aria-controls]')) {
    const dialog = byId(button.getAttribute('aria-controls'));
    const video = dialog.querySelector('video');
    button.addEventListener('click', () => {
      if (playing) togglePlayback();
      dialog.showModal();
    });
    // The native close event can be delayed when the tab is in the background.
    new MutationObserver(() => { if (!dialog.open) video.pause(); }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) dismissPresentation();
});
window.addEventListener('hashchange', restore);
window.addEventListener('keydown', (event) => {
  if (document.querySelector('.demo-dialog[open]') || event.metaKey || event.altKey || event.ctrlKey || event.defaultPrevented) return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); show(current - 1); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); show(current + 1); }
  else if (event.key === 'Home') { event.preventDefault(); show(0); }
  else if (event.key === 'End') { event.preventDefault(); show(slides.length - 1); }
  else if (event.key === 'Escape') dismissPresentation();
  else if (event.key === 'Tab' && stage.classList.contains('presenting')) {
    event.preventDefault();
    const nextTool = document.activeElement === presentPlay || (event.shiftKey && document.activeElement === stage) ? exit : presentPlay;
    nextTool.focus();
  }
  else if (event.key.toLowerCase() === 'k' && !event.repeat) { event.preventDefault(); togglePlayback(); }
  else if (event.key.toLowerCase() === 'm' && !event.repeat) { event.preventDefault(); toggleNarration(); }
  else if (event.key.toLowerCase() === 'f' && !event.repeat) { event.preventDefault(); toggleFullscreen(); }
});
restore();
loadNarration();
