const slides = [
  {
    title: 'Portada', file: '01-portada.html', duration: 12,
    voice: 'Instalar paneles solares empieza con una idea. Decidir a quién contratar es más difícil. Onto convierte lo que necesitas en un resumen para pedir cotizaciones que sí puedas comparar.',
    shot: 'Abre con el logo y la casa. Pasa a la siguiente lámina al decir «comparar».',
  },
  {
    title: 'El problema', file: '02-problema.html', duration: 16,
    voice: 'Imagina que pides dos cotizaciones para la misma casa. Las dos incluyen la instalación, pero solo una incluye el trámite con la CFE. Si comparas nada más el precio, esa diferencia es fácil de pasar por alto.',
    shot: 'Muestra las dos hojas. Lleva la atención a «Sin trámite con CFE» y después a «Con trámite con CFE».',
  },
  {
    title: 'La propuesta', file: '03-propuesta.html', duration: 16,
    voice: 'Con Onto, cuentas qué quieres hacer y, si te sirve, adjuntas una foto. La conversación reúne el alcance, la zona, el plazo y el presupuesto. Ese resumen te da un punto de partida para comparar qué ofrece cada proveedor.',
    shot: 'Recorre las tres tarjetas de izquierda a derecha. Después, corta a la demo en el navegador.',
  },
  {
    title: 'La demo solar', file: '04-demo.html', duration: 26,
    voice: 'Probemos el ejemplo solar. Quiero instalar paneles en mi casa en Zapopan durante el próximo mes, con un presupuesto de hasta 85 mil pesos. Y hay un requisito: incluir el trámite con la CFE. El resumen lo deja por escrito antes de revisar ofertas.',
    shot: 'Graba el flujo real: ejemplo solar → Zapopan → próximo mes → $85,000 MXN → proveedores y cotizaciones de ejemplo. Deja visible la etiqueta de demo local.',
  },
  {
    title: 'Comparación de cotizaciones', short: 'Comparación', file: '05-cotizaciones.html', duration: 26,
    voice: 'Solar Loma cobra 72 mil pesos, pero no incluye el trámite con la CFE. Las otras dos ofertas sí lo incluyen y están dentro del presupuesto. Voltio Verde tarda cuatro semanas y Estudio Casa Solar, tres. Ahora puedes decidir cuánto te importa el precio frente al tiempo, sin perder de vista el requisito.',
    shot: 'Destaca primero $72,000 y «No incluido». Después recorre las dos opciones que sí cumplen. Si la demo con servidor local está lista al grabar, muestra cómo entra una cotización ficticia desde una segunda ventana. Si no, usa la tabla de ejemplo.',
  },
  {
    title: 'Cierre', file: '06-cierre.html', duration: 14,
    voice: 'Hoy puedes probar el flujo con cotizaciones ficticias. Lo que sigue es conectar Gemini y habilitar el flujo para proveedores reales. La decisión, en cambio, siempre es tuya.',
    shot: 'Vuelve al logo. Antes de grabar, ajusta «Hoy» y «Siguiente paso» a lo que el producto pueda demostrar en ese momento.',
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
const progress = byId('progress');
const playTime = byId('play-time');
const prev = byId('prev');
const next = byId('next');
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
  frame.src = `${item.file}?motion=1&cue=${key}`;
  readyTimeout = setTimeout(() => unlockScene(key), 1800);
  frame.title = `Lámina ${pad(index + 1)} · ${item.title}`;
  byId('open').href = `${item.file}?motion=1`;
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
  const label = playing ? 'Pausar' : frozen ? 'Continuar' : finished ? 'Repetir' : 'Reproducir';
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

function startClock() {
  if (!ready || !playing || start !== null) return;
  start = performance.now() - elapsed * 1000;
  raf = requestAnimationFrame(tick);
}

function stopClock() {
  cancelAnimationFrame(raf);
  start = null;
}

function tick(now) {
  if (!playing || start === null) return;
  const duration = slides[current].duration;
  elapsed = Math.min(duration, (now - start) / 1000);
  renderProgress();
  if (elapsed < duration) {
    raf = requestAnimationFrame(tick);
  } else if (current < slides.length - 1) {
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
    if (start !== null) elapsed = Math.min(slides[current].duration, (performance.now() - start) / 1000);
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
byId('restart').addEventListener('click', () => show(0, { replay: true }));
full.addEventListener('click', toggleFullscreen);
exit.addEventListener('click', dismissPresentation);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) dismissPresentation();
});
window.addEventListener('hashchange', restore);
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.altKey || event.ctrlKey || event.defaultPrevented) return;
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
  else if (event.key.toLowerCase() === 'f' && !event.repeat) { event.preventDefault(); toggleFullscreen(); }
});
restore();
