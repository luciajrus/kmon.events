// Recorrido de bienvenida: se abre solo la primera vez que entra una cuenta nueva y se puede repetir desde Mi cuenta.
//
// Mientras dura (S.tour) los datos de la persona se apartan y se enseña un evento de ejemplo (src/data/ejemplo.js).
// Nada del ejemplo se guarda: persistence.js, compartir.js e invitaciones.js no escriben ni leen de la base de
// datos si S.tour está activo. Al terminar o saltarlo, todo vuelve a como estaba.
//
// Cada paso abre una pantalla y señala el elemento con data-tour="<nombre>". Si una pantalla cambia y el elemento
// ya no existe, el paso sigue funcionando sin señalar nada.
import { render } from '../app/router.js';
import { toast } from '../app/gestures.js';
import { TODAY } from '../config/constants.js';
import { exampleEvent, exampleTeam } from '../data/ejemplo.js';
import { EVENTS } from '../data/seed.js';
import { esc, iso } from '../lib/format.js';
import { signedIn } from '../services/account.js';
import { resumeSharing } from '../services/compartir.js';
import { save, saveTeam, saveUser } from '../services/persistence.js';
import { storage } from '../services/storage.js';
import { S } from '../state/store.js';

const SEEN = 'ev-tour';
const first = () => esc((S.USER.n || '').trim().split(/\s+/)[0] || '');

const STEPS = [
  { view: { page: 'inicio' }, big: 1, h: () => `Hola${first() ? ', ' + first() : ''}. Mira Kmon en un minuto`, p: 'Hemos montado una boda de ejemplo para que veas la web llena. Al terminar desaparece y tu cuenta se queda limpia.' },
  { view: { page: 'inicio' }, at: 'inicio', h: 'Primero, lo que corre prisa', p: 'Al entrar ves qué va con retraso y qué toca estos días, de todos tus eventos a la vez.' },
  { view: { page: 'detalle', tab: 'Resumen' }, at: 'ficha', h: 'Un evento, una ficha', p: 'Tareas, invitados, proveedores, presupuesto, horarios y documentos. El resumen te dice qué falta por cerrar.' },
  { view: { page: 'detalle', tab: 'Invitados', gMode: 'lista' }, at: 'invitados', h: 'Quién viene y qué come', p: 'Importa tu lista desde Excel. El día del evento marcas quién va llegando.' },
  { view: { page: 'detalle', tab: 'Invitados', gMode: 'inv' }, at: 'invitacion', h: 'Invita por WhatsApp', p: 'Mandas un enlace con tu foto y tu mensaje. Responden sin registrarse y la lista se actualiza sola.' },
  { view: { page: 'detalle', tab: 'Presupuesto' }, at: 'presupuesto', h: 'El dinero, al día', p: 'Cuánto llevas gastado, cuánto te queda y qué le debes a cada proveedor.' },
  { view: { page: 'detalle', tab: 'Temática' }, at: 'tematica', h: 'Ideas, planos y fotos', p: 'Guarda aquí la inspiración del evento. Incluido desde el plan Individual.' },
  { view: { page: 'calendario', calMode: 'escrito' }, at: 'calendario', h: 'Todo en el calendario', p: 'Cada tarea aparece en su día. Si cambia la fecha, arrástrala a otro.' },
  { view: { page: 'trabajo', wTab: 'Tareas' }, at: 'trabajo', h: 'Reparte el trabajo', p: 'Asigna tareas a tu equipo y mira cómo va cada una. Incluido desde el plan Professional.' },
  { view: { page: 'inicio' }, big: 1, h: () => mine() ? 'Eso es todo' : 'Ahora, tu evento', p: () => mine() ? 'Quitamos la boda de ejemplo y vuelves a tus eventos.' : 'Cuéntanos qué celebras, cuándo y para cuántas personas. Kmon te prepara la lista de lo que hace falta.' }
];

const KEEP = ['page', 'cur', 'tab', 'gMode', 'wTab', 'wWho', 'wCh', 'calMode', 'calView', 'calY', 'calM', 'selDay', 'filter', 'docF', 'ckF', 'ckE', 'acctView', 'gSel', 'TEAM', 'CHAT'];
let n = 0, box, spot, obs;

const mine = () => S.tour.events.some(e => !e._shared);
const txt = x => typeof x === 'function' ? x() : x;

// Cuenta nueva: todavía no ha guardado eventos ni ha visto el recorrido.
export const shouldTour = () => signedIn() && storage.getItem(SEEN) === null && storage.getItem('ev-proto3') === null;

export function startTour() {
  if (S.tour) return;
  const keep = {};
  KEEP.forEach(k => { keep[k] = S[k]; });
  S.tour = { keep, events: EVENTS.splice(0, EVENTS.length), pend: new Set(), scroll: window.scrollY };
  EVENTS.push(exampleEvent());
  Object.assign(S, { TEAM: exampleTeam(), CHAT: [], cur: 0, calView: 'mes', calY: TODAY.getFullYear(), calM: TODAY.getMonth(), selDay: iso(TODAY), wWho: 'Todos', wCh: 'general', gSel: null });
  spot = document.createElement('div');
  spot.className = 'tour-spot';
  box = document.createElement('section');
  box.className = 'tour';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'tourH');
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tour-go]');
    if (!b) return;
    const a = b.dataset.tourGo;
    if (a === 'next') go(n + 1);
    else if (a === 'prev') go(n - 1);
    else endTour(a === 'new', a === 'skip');
  });
  document.body.append(spot, box);
  document.body.classList.add('touring');
  document.getElementById('shell').classList.remove('open');
  document.getElementById('shell').inert = true;
  document.addEventListener('keydown', onKey);
  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
  // La página se puede volver a pintar sola (por ejemplo, al llegar los equipos en los que colabora).
  obs = new MutationObserver(place);
  obs.observe(document.getElementById('main'), { childList: true });
  go(0);
}

function go(k) {
  n = Math.max(0, Math.min(STEPS.length - 1, k));
  const s = STEPS[n], last = n === STEPS.length - 1;
  Object.assign(S, s.view);
  render();
  const btn = (a, t, c) => `<button type="button" class="${c}" data-tour-go="${a}">${t}</button>`;
  const acts = n === 0 ? btn('next', 'Empezar', 'btn terra') + btn('skip', 'Saltar', 'btn ghost')
    : last ? (mine() ? btn('end', 'Terminar', 'btn terra') : btn('new', 'Crear mi primer evento', 'btn terra') + btn('end', 'Ahora no', 'btn ghost'))
      : `<span class="tour-n">${n} de ${STEPS.length - 2}</span>` + btn('prev', 'Anterior', 'btn ghost') + btn('next', 'Siguiente', 'btn terra');
  box.className = 'tour' + (s.big ? ' big' : '');
  box.innerHTML = `<div class="tour-t"><h2 id="tourH" tabindex="-1">${txt(s.h)}</h2>${s.big ? '' : btn('skip', 'Saltar', 'tour-x')}</div><p>${txt(s.p)}</p><div class="tour-a">${acts}</div>`;
  const t = target();
  window.scrollTo(0, t ? t.getBoundingClientRect().top + window.scrollY - topBar() - 14 : 0);
  place();
  document.getElementById('tourH').focus({ preventScroll: true });
}

const target = () => STEPS[n].at ? document.querySelector(`#main [data-tour="${STEPS[n].at}"]`) : null;
const topBar = () => Math.max(0, document.querySelector('header.top')?.getBoundingClientRect().bottom || 0);

function place() {
  if (!S.tour) return;
  const t = target(), big = STEPS[n].big;
  spot.classList.toggle('full', !!big);
  spot.hidden = !big && !t;
  if (!t) {
    spot.removeAttribute('style');
    return;
  }
  const r = t.getBoundingClientRect(), pad = 6, w = document.documentElement.clientWidth,
    // En móvil la tarjeta ocupa todo el ancho: lo señalado termina justo encima.
    floor = w < 700 ? box.getBoundingClientRect().top - 10 : window.innerHeight - 10,
    l = Math.max(4, r.left - pad), y = Math.max(topBar() + 4, r.top - pad),
    right = Math.min(w - 4, r.right + pad), b = Math.min(floor, r.bottom + pad);
  spot.style.cssText = `left:${l}px;top:${y}px;width:${Math.max(0, right - l)}px;height:${Math.max(0, b - y)}px`;
}

function onKey(ev) {
  if (document.querySelector('dialog[open]')) return;
  if (ev.key === 'Escape') endTour(false, true);
  else if (ev.key === 'ArrowRight' && n < STEPS.length - 1) go(n + 1);
  else if (ev.key === 'ArrowLeft' && n > 0) go(n - 1);
  else if (ev.key === 'Tab') {
    // El foco no sale de la tarjeta.
    const f = [...box.querySelectorAll('button')], a = document.activeElement;
    if (ev.shiftKey && (a === f[0] || !f.includes(a))) {
      ev.preventDefault();
      f[f.length - 1].focus();
    } else if (!ev.shiftKey && a === f[f.length - 1]) {
      ev.preventDefault();
      f[0].focus();
    }
  }
}

function endTour(create, skipped) {
  const { keep, events, pend, scroll } = S.tour;
  obs.disconnect();
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('scroll', place);
  window.removeEventListener('resize', place);
  box.remove();
  spot.remove();
  document.body.classList.remove('touring');
  document.getElementById('shell').inert = false;
  EVENTS.splice(0, EVENTS.length, ...events);
  Object.assign(S, keep);
  S.tour = null;
  try {
    storage.setItem(SEEN, '1');
  } catch (x) {}
  // Si algo propio pidió guardarse durante el recorrido, se guarda ahora con los datos de verdad.
  if (pend.has('events')) save();
  if (pend.has('team')) saveTeam();
  if (pend.has('user')) saveUser();
  resumeSharing();
  render();
  window.scrollTo(0, scroll);
  if (create) document.getElementById('newBtn').click();
  else if (skipped) toast('Puedes ver el recorrido cuando quieras desde Mi cuenta');
}
