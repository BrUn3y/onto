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
