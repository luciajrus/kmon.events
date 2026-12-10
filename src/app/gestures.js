// Gestos táctiles y de ratón:
// - Calendario: arrastrar una tarea a otro día para cambiar su fecha (ratón: arrastrar; móvil: mantener pulsado y arrastrar).
// - Eventos: mantener pulsada una tarjeta (o clic derecho, o el botón ⋯) para ver la opción de eliminar.
import { render } from './router.js';
import { MES } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { d, esc } from '../lib/format.js';
import { save } from '../services/persistence.js';
import { S } from '../state/store.js';

const HOLD = 420; // ms que hay que mantener pulsado en pantallas táctiles
let drag = null, // arrastre en curso o pendiente
  hold = null, // pulsación larga pendiente sobre una tarjeta de evento
  eatClick = false;

const dayTxt = s => `${d(s).getUTCDate()} de ${MES[d(s).getUTCMonth()]}`;

// ---------- Aviso breve con "Deshacer" ----------
let toastT = 0;
export function toast(msg, undo) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Deshacer</button>' : ''}`;
  if (undo) t.querySelector('button').onclick = () => {
    undo();
    t.classList.remove('show');
  };
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 6000);
}

// ---------- Calendario: arrastrar tareas ----------
function startDrag() {
  const r = drag.el.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'dragghost';
  g.textContent = drag.el.dataset.tname || drag.el.textContent.trim();
  g.style.setProperty('--c', drag.el.dataset.tcol || 'var(--lav)');
  g.style.width = Math.min(240, Math.max(120, r.width)) + 'px';
  document.body.appendChild(g);
  drag.ghost = g;
  drag.on = true;
  drag.el.classList.add('dragging');
  document.body.classList.add('isdragging');
  if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {}
  moveGhost(drag.x, drag.y);
}

function moveGhost(x, y) {
  const gw = drag.ghost.offsetWidth;
  drag.ghost.style.transform = `translate(${Math.max(8, Math.min(x + 12, innerWidth - gw - 8))}px,${y - 46}px)`;
  const el = document.elementFromPoint(x, y),
    t = el && el.closest('[data-drop]');
  if (t !== drag.over) {
    drag.over && drag.over.classList.remove('dropover');
    t && t.classList.add('dropover');
    drag.over = t;
  }
}

function endDrag(ok) {
  if (!drag) return;
  clearTimeout(drag.timer);
  const { on, over, el } = drag;
  drag.ghost && drag.ghost.remove();
  over && over.classList.remove('dropover');
  el.classList.remove('dragging');
  document.body.classList.remove('isdragging');
  drag = null;
  if (!on) return;
  eatClick = true;
  setTimeout(() => eatClick = false, 400);
  if (!ok || !over) return;
  const [i, k] = el.dataset.task.split(':').map(Number),
    T = EVENTS[i] && EVENTS[i].tasks[k],
    to = over.dataset.drop;
  if (!T || T[2] === to) return;
  const from = T[2];
  T[2] = to;
  S.selDay = to;
  save();
  render();
  toast(`«${T[0]}» pasa al ${dayTxt(to)}`, () => {
    T[2] = from;
    save();
    render();
  });
}

// ---------- Eventos: menú de la tarjeta ----------
export function closeCardMenu() {
  document.querySelectorAll('.evmenu').forEach(m => m.remove());
  document.querySelectorAll('.evw.menuon').forEach(w => w.classList.remove('menuon'));
}

export function openCardMenu(w) {
  closeCardMenu();
  const i = +w.dataset.evw,
    e = EVENTS[i];
  if (!e) return;
  const m = document.createElement('div');
  m.className = 'evmenu';
  m.setAttribute('role', 'menu');
  m.innerHTML = `<button type="button" role="menuitem" data-ev="${i}">Abrir evento</button>${EVENTS[i] && EVENTS[i]._shared ? '' : `<button type="button" role="menuitem" class="del" data-evdel="${i}">Eliminar</button>`}`;
  w.appendChild(m);
  w.classList.add('menuon');
  if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {}
  m.querySelector('button').focus({ preventScroll: true });
}

export function init() {
  document.addEventListener('pointerdown', ev => {
    if (ev.button > 0) return;
    // Arrastrar tareas en el calendario
    const el = S.page === 'calendario' && ev.target.closest('[data-task]');
    if (el) {
      drag = { el, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, touch: ev.pointerType !== 'mouse', on: false, over: null };
      if (drag.touch) drag.timer = setTimeout(() => drag && !drag.on && startDrag(), HOLD);
      return;
    }
    // Mantener pulsada una tarjeta de evento
    const w = S.page === 'eventos' && ev.pointerType !== 'mouse' && ev.target.closest('.evw');
    if (w && !ev.target.closest('.evmenu,.evmore')) {
      hold = { w, x: ev.clientX, y: ev.clientY, timer: setTimeout(() => {
        if (!hold) return;
        hold.fired = true;
        eatClick = true;
        setTimeout(() => eatClick = false, 700);
        openCardMenu(hold.w);
      }, 550) };
    }
    if (!ev.target.closest('.evmenu,.evmore')) closeCardMenu();
  });
  document.addEventListener('pointermove', ev => {
    if (hold && Math.hypot(ev.clientX - hold.x, ev.clientY - hold.y) > 10) {
      clearTimeout(hold.timer);
      hold = null;
    }
    if (!drag) return;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    const far = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
    if (!drag.on) {
      if (drag.touch && far > 10) endDrag(false); // es un desplazamiento, no un arrastre
      else if (!drag.touch && far > 6) startDrag();
      return;
    }
    moveGhost(drag.x, drag.y);
  });
  document.addEventListener('pointerup', () => {
    if (hold) {
      clearTimeout(hold.timer);
      hold = null;
    }
    endDrag(true);
  });
  document.addEventListener('pointercancel', () => {
    if (hold) {
      clearTimeout(hold.timer);
      hold = null;
    }
    endDrag(false);
  });
  // Mientras se arrastra con el dedo, la página no debe desplazarse.
  document.addEventListener('touchmove', ev => {
    if (drag && drag.on) ev.preventDefault();
  }, { passive: false });
  // Tras soltar, el clic que genera el navegador no debe abrir nada.
  document.addEventListener('click', ev => {
    if (!eatClick) return;
    eatClick = false;
    ev.preventDefault();
    ev.stopPropagation();
  }, true);
  document.addEventListener('contextmenu', ev => {
    if (drag) {
      ev.preventDefault();
      return;
    }
    // Clic derecho (ordenador) o pulsación larga (Android) sobre una tarjeta de evento.
    const w = S.page === 'eventos' && ev.target.closest('.evw');
    if (w) {
      ev.preventDefault();
      if (!w.querySelector('.evmenu')) openCardMenu(w);
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      closeCardMenu();
      endDrag(false);
    }
  });
}
