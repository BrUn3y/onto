import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import './style.css';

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
