// Recorrido de bienvenida: se abre solo la primera vez que entra una cuenta nueva y se puede repetir desde Mi cuenta.
//
// Mientras dura (S.tour) los datos de la persona se apartan y se enseña un evento de ejemplo (src/data/ejemplo.js).
// Nada del ejemplo se guarda: persistence.js, compartir.js e invitaciones.js no escriben ni leen de la base de
// datos si S.tour está activo. Al terminar o saltarlo, todo vuelve a como estaba.
//
// Cada paso abre una pantalla y pone un bocadillo al lado del botón que lleva a ella. El botón se busca por su id o
// por sus atributos data-page / data-tab / data-gmode; en móvil, lo que está en el menú se señala en las 3 rayitas.
// Si el botón no existe, el bocadillo sale centrado y el recorrido sigue.
import { render } from '../app/router.js';
import { toast } from '../app/gestures.js';
import { TODAY } from '../config/constants.js';
import { exampleChat, exampleEvent, exampleTeam } from '../data/ejemplo.js';
import { EVENTS } from '../data/seed.js';
import { esc, iso } from '../lib/format.js';
import { signedIn } from '../services/account.js';
import { resumeSharing } from '../services/compartir.js';
import { save, saveTeam, saveUser } from '../services/persistence.js';
import { storage } from '../services/storage.js';
import { S } from '../state/store.js';

const SEEN = 'ev-tour';
const first = () => esc((S.USER.n || '').trim().split(/\s+/)[0] || '');

const nav = p => `.drawer [data-page="${p}"]`, tab = t => `#main [data-tab="${t}"]`;
const ev = (t, more) => ({ page: 'detalle', tab: t, ...more }), work = t => ({ page: 'trabajo', wTab: t });
const STEPS = [
  { view: { page: 'inicio' }, h: () => `Hola${first() ? ', ' + first() : ''}`, p: 'Te enseñamos Kmon con una boda de ejemplo. Al terminar, desaparece.' },
  { view: { page: 'inicio' }, at: nav('inicio'), h: 'Inicio', p: 'Lo urgente, lo primero.' },
  { view: { page: 'eventos' }, at: nav('eventos'), h: 'Eventos', p: 'Todos en un sitio.' },
  { view: ev('Resumen'), at: tab('Resumen'), h: 'Resumen', p: 'Lo que falta por cerrar.' },
  { view: ev('Checklist'), at: '#main [data-edit="task:3"]', side: 'izquierda', h: 'El lápiz', p: 'Donde lo veas, puedes editar.' },
  { view: ev('Invitados', { gMode: 'lista' }), at: tab('Invitados'), h: 'Invitados', p: 'Impórtalos desde Excel.' },
  { view: ev('Invitados', { gMode: 'inv' }), at: '#main [data-gmode="inv"]', h: 'Invitación', p: 'Envíala por WhatsApp.' },
  { view: ev('Invitados', { gMode: 'dia' }), at: '#main [data-gmode="dia"]', h: 'Día del evento', p: 'Marca quién va llegando.' },
  { view: ev('Proveedores'), at: tab('Proveedores'), h: 'Proveedores', p: 'Contratados y por cerrar.' },
  { view: ev('Presupuesto'), at: tab('Presupuesto'), h: 'Presupuesto', p: 'Gastado y por pagar.' },
  { view: ev('Cronograma'), at: tab('Cronograma'), h: 'Cronograma', p: 'El día, hora a hora.' },
  { view: ev('Temática'), at: tab('Temática'), h: 'Temática', p: 'Fotos e ideas. Desde el plan Individual.' },
  { view: ev('Documentos'), at: tab('Documentos'), h: 'Documentos', p: 'Contratos y facturas.' },
  { view: ev('Documentos'), at: '#main [data-export]', h: 'Exportar', p: 'Todo el evento en PDF.' },
  { view: { page: 'calendario', calMode: 'escrito' }, at: nav('calendario'), h: 'Calendario', p: 'Arrastra una tarea a otro día.' },
  { view: { page: 'checklist' }, at: nav('checklist'), h: 'Checklist', p: 'Las tareas de todos tus eventos.' },
  { view: work('Tareas'), at: nav('trabajo'), h: 'Zona de trabajo', p: 'Reparte tareas. Desde el plan Professional.' },
  { view: work('Chat'), at: '#main [data-wtab="Chat"]', h: 'Chat', p: 'Muy pronto, en directo con tu equipo.' },
  { view: work('Equipo'), at: '#main [data-wtab="Equipo"]', h: 'Equipo', p: 'Comparte eventos con quien quieras.' },
  { view: { page: 'inicio' }, at: '#newBtn', h: () => mine() ? 'Eso es todo' : 'Te toca', p: () => mine() ? 'Vuelves a tus eventos.' : 'Crea aquí tu primer evento.' }
];

const KEEP = ['page', 'cur', 'tab', 'gMode', 'wTab', 'wWho', 'wCh', 'calMode', 'calView', 'calY', 'calM', 'selDay', 'filter', 'docF', 'ckF', 'ckE', 'acctView', 'gSel', 'TEAM', 'CHAT'];
let n = 0, paused = false, box, spot, obs;

const mine = () => S.tour.events.some(e => !e._shared);
const txt = x => typeof x === 'function' ? x() : x;

// Cuenta nueva: todavía no ha guardado eventos ni ha visto el recorrido.
export const shouldTour = () => signedIn() && storage.getItem(SEEN) === null && storage.getItem('ev-proto3') === null;

// Botón «Ver el recorrido» de Mi cuenta.
document.addEventListener('click', ev => {
  if (ev.target.closest('[data-tourstart]')) startTour();
});

export function startTour() {
  if (S.tour) return;
  const keep = {};
  KEEP.forEach(k => { keep[k] = S[k]; });
  paused = false;
  S.tour = { keep, events: EVENTS.splice(0, EVENTS.length), pend: new Set(), scroll: window.scrollY };
  EVENTS.push(exampleEvent());
  Object.assign(S, { TEAM: exampleTeam(), CHAT: exampleChat(), cur: 0, calView: 'mes', calY: TODAY.getFullYear(), calM: TODAY.getMonth(), selDay: iso(TODAY), wWho: 'Todos', wCh: 'general', gSel: null });
  // Marco sobre el botón señalado: pulsarlo también pasa al siguiente.
  spot = document.createElement('button');
  spot.type = 'button';
  spot.className = 'tour-spot';
  spot.tabIndex = -1;
  spot.setAttribute('aria-hidden', 'true');
  spot.addEventListener('click', () => n < STEPS.length - 1 ? go(n + 1) : endTour(!mine(), false));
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
    else if (a === 'pause') {
      paused = !paused;
      b.textContent = paused ? 'Seguir' : 'Pausar';
      box.classList.toggle('quieto', paused);
    }
    else endTour(a === 'new', a === 'skip');
  });
  // Avanza solo: al llenarse la línea del bocadillo pasa al siguiente. Se para con Pausar o con el ratón
  // encima; cada uno dura según lo que hay que leer. Con «reducir movimiento» no avanza solo.
  box.addEventListener('animationend', () => go(n + 1));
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
  const acts = n === 0 ? btn('next', 'Empezar', 'btn terra') + btn('skip', 'Saltar', 'tour-x')
    : last ? (mine() ? btn('end', 'Terminar', 'btn terra') : btn('new', 'Crear evento', 'btn terra') + btn('end', 'Ahora no', 'tour-x'))
      : btn('next', 'Siguiente', 'btn terra') + btn('pause', paused ? 'Seguir' : 'Pausar', 'tour-x tour-auto') + btn('skip', 'Saltar', 'tour-x');
  const secs = 1.4 + (txt(s.h) + ' ' + txt(s.p)).split(' ').length * .32;
  box.classList.toggle('quieto', paused);
  box.innerHTML = `<h2 id="tourH" tabindex="-1">${txt(s.h)}</h2><p>${txt(s.p)}</p><div class="tour-a">${acts}</div><i class="tour-p" aria-hidden="true"></i>${n && !last ? `<i class="tour-l" aria-hidden="true" style="animation-duration:${secs.toFixed(1)}s"></i>` : ''}`;
  // Las pestañas se dejan justo debajo del bocadillo, para que se vea el contenido que abren.
  const t = target();
  if (s.side) {
    // El lápiz: se ve la pantalla desde arriba, salvo que quede fuera.
    window.scrollTo(0, 0);
    if (t && t.getBoundingClientRect().bottom > window.innerHeight - 120) t.scrollIntoView({ block: 'center' });
  } else window.scrollTo(0, t && t.closest('#main') ? t.getBoundingClientRect().top + window.scrollY - topBar() - box.offsetHeight - 34 : 0);
  place();
  document.getElementById('tourH').focus({ preventScroll: true });
}

const topBar = () => Math.max(0, document.querySelector('header.top')?.getBoundingClientRect().bottom || 0);
const seen = el => {
  const r = el && el.getBoundingClientRect();
  return !!r && r.width > 0 && r.right > 0 && r.left < document.documentElement.clientWidth;
};
function target() {
  const at = STEPS[n].at, el = at && document.querySelector(at);
  if (seen(el)) return el;
  const bg = document.getElementById('burger');
  return at && at.startsWith('.drawer') && seen(bg) ? bg : null;
}

// Coloca el marco sobre el botón y el bocadillo a su lado: a la derecha en el menú lateral, a la izquierda en el lápiz, encima en las
// pestañas y debajo en la barra de arriba.
function place() {
  if (!S.tour) return;
  const t = target(), w = document.documentElement.clientWidth, gap = 14;
  spot.hidden = !t;
  box.dataset.side = t ? '' : 'centro';
  if (!t) {
    box.style.cssText = '';
    return;
  }
  const r = t.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight,
    side = STEPS[n].side || (t.closest('.drawer') ? 'derecha' : t.closest('#main') && r.top - bh - gap > topBar() ? 'arriba' : 'abajo'),
    lado = side === 'derecha' || side === 'izquierda';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const x = side === 'derecha' ? r.right + gap : side === 'izquierda' ? Math.max(12, r.left - bw - gap) : clamp(cx - bw / 2, 12, w - bw - 12),
    y = lado ? clamp(cy - 34, 12, window.innerHeight - bh - 12) : side === 'arriba' ? r.top - bh - gap : r.bottom + gap;
  box.dataset.side = side;
  box.style.cssText = `left:${x}px;top:${y}px;--p:${lado ? clamp(cy - y, 14, bh - 14) : clamp(cx - x, 16, bw - 16)}px`;
  spot.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px`;
}

function onKey(ev) {
  if (document.querySelector('dialog[open]')) return;
  if (ev.key === 'Escape') endTour(false, true);
  else if (ev.key === 'ArrowRight' && n < STEPS.length - 1) go(n + 1);
  else if (ev.key === 'ArrowLeft' && n > 0) {
    paused = true;
    go(n - 1);
  }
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
