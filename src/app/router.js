// Navegación: pinta la página actual y gestiona el menú lateral.
import { PL } from '../lib/domain.js';
import { ini } from '../lib/format.js';
import { pCal } from '../pages/calendario.js';
import { pCheck } from '../pages/checklist.js';
import { pColabora } from '../pages/colabora.js';
import { pCuenta } from '../pages/cuenta.js';
import { pDetalle } from '../pages/evento.js';
import { pEventos } from '../pages/eventos.js';
import { pInicio } from '../pages/inicio.js';
import { pGuest } from '../pages/invitacion.js';
import { pWork } from '../pages/trabajo.js';
import { S } from '../state/store.js';
import { signedIn } from '../services/account.js';

export const TITLES = {
  inicio: 'Inicio',
  eventos: 'Eventos',
  calendario: 'Calendario',
  trabajo: 'Zona de trabajo',
  cuenta: 'Mi cuenta',
  checklist: 'Checklist',
  colabora: 'Equipos',
  detalle: 'Evento'
};

export function render() {
  const m = document.getElementById('main');
  document.body.classList.toggle('guestview', S.page === 'guest');
  if (S.page === 'guest') {
    m.innerHTML = pGuest(S.guestEv);
    return;
  }
  m.innerHTML = (S.page === 'inicio' ? pInicio() : S.page === 'eventos' ? pEventos() : S.page === 'calendario' ? pCal() : S.page === 'checklist' ? pCheck() : S.page === 'trabajo' ? pWork() : S.page === 'cuenta' ? pCuenta() : S.page === 'colabora' ? pColabora() : pDetalle()) + (signedIn() ? '' : '<p class="note">Prototipo con datos de ejemplo. Los cambios se guardan solo en este navegador.</p>');
  document.getElementById('ptitle').textContent = TITLES[S.page];
  document.getElementById('meBtn').textContent = ini(S.USER.n || S.USER.mail || 'K');
  document.getElementById('planFoot').textContent = 'Plan ' + PL().n + (signedIn() ? '' : ' · prototipo con datos de ejemplo.');
  {
    const mm = document.getElementById('msgs');
    if (mm) mm.scrollTop = mm.scrollHeight;
  }
  const tb = document.querySelector('nav.tabs'),
    on = tb && tb.querySelector('.on');
  if (on) tb.scrollLeft = on.offsetLeft - tb.clientWidth / 2 + on.offsetWidth / 2;
  document.querySelectorAll('.drawer .nav').forEach(b => b.classList.toggle('on', b.dataset.page === S.page || S.page === 'detalle' && b.dataset.page === 'eventos' || S.page === 'colabora' && b.dataset.page === 'trabajo'));
}

export const shell = document.getElementById('shell');

export const menu = o => shell.classList.toggle('open', o);

export function init() {
  document.getElementById('burger').onclick = () => menu(true);
  document.getElementById('scrim').onclick = () => menu(false);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') menu(false);
  });
}
