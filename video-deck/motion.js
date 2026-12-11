// Plain canvas frames stay static. The player opts in and controls the clock.
const scene = new URLSearchParams(location.search);
if (scene.has('motion')) {
  const root = document.documentElement;
  const key = scene.get('cue');
  root.dataset.motion = key ? 'paused' : 'running';

  if (key) {
    const fallback = window.setTimeout(() => { root.dataset.motion = 'running'; }, 2400);
    window.addEventListener('message', (event) => {
      if (event.source !== parent || event.data?.type !== 'onto-scene-clock' || event.data.key !== key) return;
      clearTimeout(fallback);
      root.dataset.motion = event.data.paused ? 'paused' : 'running';
    });
    document.addEventListener('DOMContentLoaded', async () => {
      await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 900))]);
      parent.postMessage({ type: 'onto-scene-ready', key }, '*');
    }, { once: true });
  }
}
