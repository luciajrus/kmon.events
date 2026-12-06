// Diálogo de vista previa de archivos.
import { render } from '../app/router.js';
import { EVENTS } from '../data/seed.js';
import { esc } from '../lib/format.js';
import { save } from '../services/persistence.js';
import { S } from '../state/store.js';

export const pdlg = document.getElementById('pdlg');

export function preview(kind, i) {
  const e = EVENTS[S.cur],
    f = e[kind][i];
  document.getElementById('pBody').innerHTML = `<h2>${esc(f.name)}</h2>` + (f.data && (f.kind === 'img' || (f.type || '').startsWith('image/')) ? `<img src="${esc(f.data)}" alt="">` : f.data ? `<p><a href="${esc(f.data)}" target="_blank" rel="noopener">Abrir el archivo</a></p>` : '<p class="meta">Documento de ejemplo, sin archivo real.</p>');
  S.pDel = () => e[kind].splice(i, 1);
  try {
    pdlg.showModal();
  } catch (x) {
    pdlg.setAttribute('open', '');
  }
}

export function init() {
  document.getElementById('pClose').onclick = () => pdlg.close();
  document.getElementById('pDel').onclick = () => {
    S.pDel && S.pDel();
    pdlg.close();
    save();
    render();
  };
}
