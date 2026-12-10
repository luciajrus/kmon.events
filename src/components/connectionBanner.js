// Aviso discreto del estado de la conexión (solo con cuenta, porque es cuando los datos van a la nube):
//  - Sin conexión: los cambios se guardan en este dispositivo y se suben solos al volver internet.
//  - Al volver: "Guardando tus cambios…" mientras se suben y "Todo guardado" unos segundos.
//  - Si la nube rechaza los cambios por otro motivo, se avisa y se sigue reintentando.
import { onSyncStatus, syncStatus } from '../services/storage.js';

let bar = null, hideTimer = null, wasDown = false, started = false;

function show(cls, text) {
  clearTimeout(hideTimer);
  bar.className = 'netbar on ' + cls;
  bar.innerHTML = `<i aria-hidden="true"></i><span>${text}</span>`;
  document.body.classList.add('netbar-on');
}

function hide() {
  bar.classList.remove('on');
  document.body.classList.remove('netbar-on');
}

function update(st) {
  if (!st) return;
  if (st.offline) {
    wasDown = true;
    return show('off', st.pending ? 'Sin conexión. Tus cambios están guardados en este dispositivo y se subirán al volver.' : 'Sin conexión. Puedes seguir trabajando: se guardará al volver.');
  }
  if (st.failing && st.pending) {
    wasDown = true;
    return show('err', 'No se han podido guardar los cambios en la nube. Siguen en este dispositivo y se reintentará solo.');
  }
  if (wasDown && st.pending) return show('sync', 'Conexión recuperada. Guardando tus cambios…');
  if (wasDown) {
    wasDown = false;
    show('ok', 'Todo guardado.');
    hideTimer = setTimeout(hide, 3000);
    return;
  }
  if (bar.classList.contains('on') && !bar.classList.contains('ok')) hide();
}

export function init() {
  if (started || !syncStatus()) return;
  started = true;
  bar = document.createElement('div');
  bar.id = 'netbar';
  bar.className = 'netbar';
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  document.body.appendChild(bar);
  onSyncStatus(update);
  update(syncStatus());
}
