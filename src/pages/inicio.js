// Página de inicio: próximo evento, lo urgente y los próximos 14 días.
import { MES, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { analyse, items, prog, upcoming } from '../lib/domain.js';
import { d, days, esc, fdate } from '../lib/format.js';
import { S } from '../state/store.js';
import { colabBanner } from './colabora.js';

export function pInicio() {
  const up = upcoming(),
    nx = up[0];
  const all = [];
  EVENTS.forEach((e, i) => analyse(e).miss.forEach(m => all.push({
    ...m,
    ev: e.name,
    i
  })));
  all.sort((a, b) => b.hi - a.hi);
  const lim = new Date(TODAY);
  lim.setDate(lim.getDate() + 14);
  const wk = items().filter(x => x.kind !== 'done' && x.kind !== 'late' && d(x.date) >= TODAY && d(x.date) <= lim).sort((a, b) => a.date.localeCompare(b.date));
  const nombre = (S.USER.n || '').trim().split(/\s+/)[0];
  let h = `<h1>${nombre ? 'Hola, ' + esc(nombre) : 'Hola'}</h1><p class="meta" style="margin:0">${TODAY.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })} · ${up.length} eventos en marcha</p>` + colabBanner();
  if (!EVENTS.length) {
    return h + `<section class="card welcome"><h2>Te damos la bienvenida a Kmon</h2><p>Empieza creando tu primer evento. Cuéntalo con tus palabras o usa una plantilla, y Kmon te dirá qué necesitas y qué te falta: tareas, proveedores, invitados y presupuesto.</p><button class="btn terra" data-newev="1">+ Crear mi primer evento</button></section>`;
  }
  if (nx) {
    const p = prog(nx.e),
      L = days(d(nx.e.date), TODAY);
    h += `<div class="hero" data-ev="${nx.i}"><div><small>Tu próximo evento</small><h2>${esc(nx.e.name)}</h2><small>${fdate(nx.e.date)} · ${esc(nx.e.place || 'Lugar sin definir')}</small><div class="hbar"><i style="width:${p}%"></i></div><small>${p}% preparado</small></div><div class="num">${L}<span>días</span></div></div>`;
  }
  h += `<div class="quick"><button data-page="eventos"><b>${EVENTS.length}</b><span>Eventos</span></button><button data-page="calendario"><b>${wk.length}</b><span>Próximos 14 días</span></button><button data-page="checklist"><b>${EVENTS.reduce((n, e) => n + e.tasks.filter(t => !t[3]).length, 0)}</b><span>Tareas pendientes</span></button><button data-scroll="falta"><b style="color:var(--terra)">${all.filter(x => x.hi).length}</b><span>Urgentes</span></button></div>`;
  h += `<div class="two" data-tour="inicio"><section class="card" id="falta"><h2>Qué te falta</h2>${all.length ? `<ul class="miss">${all.slice(0, 7).map(m => `<li class="${m.hi ? 'hi' : ''}" data-ev="${m.i}" style="cursor:pointer"><div>${esc(m.t)}<small>${esc(m.ev)} · ${esc(m.s)}</small></div></li>`).join('')}</ul>${all.length > 7 ? `<p class="meta" style="margin:10px 0 0">Y ${all.length - 7} cosas más dentro de cada evento.</p>` : ''}` : '<p>No falta nada. Todo al día.</p>'}</section>
 <section class="card"><h2>Próximos 14 días</h2>${wk.length ? `<ul class="week">${wk.map(x => {
    const D = d(x.date);
    return `<li data-ev="${x.i}" style="cursor:pointer"><b style="color:${x.c}">${D.getDate()}<span>${MES[D.getMonth()].slice(0, 3)}</span></b><div>${x.kind === 'ev' ? '<strong>' + esc(x.t) + '</strong>' : esc(x.t)}<small class="meta" style="display:block;font-size:13px">${x.kind === 'ev' ? 'Día del evento' : esc(x.ev)}</small></div></li>`;
  }).join('')}</ul>` : '<p class="meta">Nada previsto.</p>'}
 <button class="btn ghost" data-page="calendario" style="margin-top:14px">Ver calendario completo</button></section></div>`;
  return h;
}

