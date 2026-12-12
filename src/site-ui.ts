import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import './style.css';

const navToggle = document.querySelector<HTMLButtonElement>('.nav-toggle');
const siteNav = document.getElementById('site-nav');
if (navToggle && siteNav) {
  const mobile = window.matchMedia('(max-width: 740px)');
  const isOpen = () => navToggle.getAttribute('aria-expanded') === 'true';
  const closeMenu = () => navToggle.setAttribute('aria-expanded', 'false');
  navToggle.addEventListener('click', () => navToggle.setAttribute('aria-expanded', String(!isOpen())));

  navToggle.closest('header')?.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !mobile.matches || !isOpen()) return;
    event.preventDefault();
    closeMenu();
    navToggle.focus();
  });
  siteNav.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !mobile.matches || !isOpen() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    closeMenu();
    const section = document.getElementById(link.hash.slice(1));
    if (section) {
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    }
  });
  mobile.addEventListener('change', () => {
    if (mobile.matches && siteNav.contains(document.activeElement)) navToggle.focus();
    closeMenu();
  });
  navToggle.hidden = false;
}

const soonDialog = document.querySelector<HTMLDialogElement>('#soon-dialog');
const soonDescription = document.getElementById('soon-description');
if (soonDialog && soonDescription) {
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-soon]')) {
    button.addEventListener('click', () => {
      soonDescription.textContent = button.dataset.soon ?? '';
      soonDialog.showModal();
    });
  }
}

const videoFrame = document.getElementById('onto-video');
const videoPlay = document.getElementById('onto-video-play');
const embedUrl = videoFrame?.dataset.embedUrl;
if (videoFrame && videoPlay && embedUrl) {
  videoPlay.hidden = false;
  videoPlay.addEventListener('click', () => {
    const player = document.createElement('iframe');
    player.title = 'Video de presentación de Onto';
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.allow = 'autoplay; encrypted-media; picture-in-picture';
    player.allowFullscreen = true;
    player.src = embedUrl;
    videoFrame.replaceChildren(player);
    player.focus();
  }, { once: true });
}
