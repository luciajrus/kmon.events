// Página de inicio: línea de tiempo de los eventos, tareas atrasadas, lo siguiente y lo que aún falta.
import { timeline } from '../components/timeline.js';
import { TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { analyse, evCol, items, pasado } from '../lib/domain.js';
import { corto, esc } from '../lib/format.js';
import { S } from '../state/store.js';
import { colabBanner } from './colabora.js';

const MAX = 8;
const cap = s => s[0].toUpperCase() + s.slice(1);

export function pInicio() {
  const nombre = (S.USER.n || '').trim().split(/\s+/)[0];
  const hoy = TODAY.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  if (!EVENTS.length) {
    return `<h1>${nombre ? 'Hola, ' + esc(nombre) : 'Hola'}</h1>` + colabBanner() + `<section class="card welcome"><h2>Te damos la bienvenida a Kmon</h2><p>Empieza creando tu primer evento. Cuéntalo con tus palabras o usa una plantilla, y Kmon te dirá qué necesitas y qué te falta: tareas, proveedores, invitados y presupuesto.</p><button class="btn terra" data-newev="1">+ Crear mi primer evento</button></section>`;
  }
  const all = items().sort((a, b) => a.date.localeCompare(b.date)),
    late = all.filter(x => x.kind === 'late'),
    next = all.filter(x => x.kind === 'task' || x.kind === 'ev' && new Date(x.date) >= TODAY),
    // Lo que falta y no es una tarea con fecha: proveedores sin contratar, invitados sin responder, presupuesto, cronograma.
    falta = [];
  EVENTS.forEach((e, i) => {
    if (pasado(e)) {
      const n = analyse(e).cerrar.length;
      if (n) falta.push({ t: n === 1 ? 'Cerrar 1 tarea' : `Cerrar ${n} tareas`, ev: e.name, i, hi: 2 }); // arriba: se quita con un toque
      return;
    }
    const tareas = new Set(e.tasks.map(t => t[0]));
    analyse(e).miss.forEach(m => tareas.has(m.t) || falta.push({ t: m.t, ev: e.name, i, hi: m.hi }));
  });
  falta.sort((a, b) => b.hi - a.hi);
  const fila = x => `<button class="agr ${x.kind || ''}" data-ev="${x.i}"${x.kind === 'ev' ? ` style="--c:${evCol(EVENTS[x.i])}"` : ''}>${x.date ? `<span class="dd">${corto(x.date)}</span>` : ''}<span>${esc(x.t)}</span><small>${x.kind === 'ev' ? 'Día del evento' : esc(x.ev)}</small></button>`;
  const lista = (l, page, otros) => l.slice(0, MAX).map(fila).join('') + (l.length > MAX ? `<button class="linkbtn mas" data-page="${page}">${l.length - MAX} más en ${otros}</button>` : '');
  return `<h1>${cap(hoy)}</h1>` + colabBanner() + timeline() + `<div class="ag2"><div><section><h2>Atrasado</h2>${late.length ? lista(late, 'checklist', 'Checklist') : '<p class="meta">Nada atrasado.</p>'}</section>${falta.length ? `<section id="falta" class="sinf"><h2>También falta</h2>${lista(falta, 'eventos', 'cada evento')}</section>` : ''}</div>
 <section><h2>Lo siguiente</h2>${next.length ? lista(next, 'calendario', 'Calendario') : '<p class="meta">Nada pendiente.</p>'}</section></div>`;
}
