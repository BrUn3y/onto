import type { Brief } from './workflow';

export function reviewWhatsAppMessage(brief: Brief, returnFocus: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'whatsapp-dialog';
  dialog.setAttribute('aria-labelledby', 'whatsapp-title');
  dialog.setAttribute('aria-describedby', 'whatsapp-instructions');
  dialog.innerHTML = `
    <h2 id="whatsapp-title">Solicitar cotización por WhatsApp</h2>
    <p id="whatsapp-instructions">Revisa el mensaje y quita cualquier dato personal antes de compartirlo. Tú eliges el contacto en WhatsApp y decides si lo envías. Onto no contacta al proveedor ni registra el envío.</p>
    <label for="whatsapp-message">Mensaje para el proveedor</label>
    <textarea id="whatsapp-message" rows="9" maxlength="2500" autofocus required></textarea>
    <div class="whatsapp-actions">
      <a class="button button-primary" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
      <form method="dialog"><button class="button button-outline">Cerrar</button></form>
    </div>`;

  const message = dialog.querySelector('textarea')!;
  message.value = [
    'Hola, ¿me podrían cotizar este proyecto?',
    '',
    `Proyecto: ${brief.scope}`,
    `Zona: ${brief.location}`,
    `Plazo deseado: ${brief.timing}`,
    `Presupuesto estimado: ${brief.budget}`,
    '',
    '¿Podrían indicarme el precio total, el plazo, la garantía y qué incluye o excluye la cotización? Gracias.',
  ].join('\n');

  const link = dialog.querySelector('a')!;
  function updateLink() {
    const text = message.value.trim();
    if (text) {
      // No recipient, login credential, provider invite, or project access key is added.
      const url = new URL('https://wa.me/');
      url.searchParams.set('text', text);
      link.href = url.href;
    } else {
      link.removeAttribute('href');
    }
    link.setAttribute('aria-disabled', String(!text));
  }

  message.addEventListener('input', updateLink);
  dialog.addEventListener('close', () => {
    dialog.remove();
    returnFocus();
  }, { once: true });
  updateLink();
  document.body.append(dialog);
  dialog.showModal();
}
