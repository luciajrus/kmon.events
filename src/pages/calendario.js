// Página Calendario: vistas Mes (Apilado o Detalles), Semana y Día.
import { MES, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { evCol, items } from '../lib/domain.js';
import { d, esc, iso } from '../lib/format.js';
import { S } from '../state/store.js';

const DS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const addD = (s, n) => {
  const x = new Date(s);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const wd = s => (d(s).getUTCDay() + 6) % 7;
const sortIts = its => its.sort((a, b) => (b.kind === 'ev') - (a.kind === 'ev'));
// Atributos para poder arrastrar una tarea a otro día (ver app/gestures.js).
const dt = y => y.kind === 'ev' ? '' : ` data-task="${y.i}:${y.k}" data-tname="${esc(y.t)}" data-tcol="${y.c}"`;
const chip = (y, drag) => y.kind === 'ev' ? `<span class="chipc ev" style="background:${y.c}">${esc(y.t)}</span>` : `<span class="chipc ${y.kind}"${drag ? dt(y) : ''} style="background:color-mix(in srgb,${y.c} 22%,transparent)">${esc(y.t)}</span>`;
const sub = y => (y.kind === 'ev' ? 'Día del evento' : esc(y.ev)) + (y.kind === 'late' ? ' · vencida' : y.kind === 'done' ? ' · hecha' : '');
const li = y => `<li data-ev="${y.i}"${dt(y)} style="cursor:pointer"><b style="color:${y.c}">${d(y.date).getDate()}<span>${MES[d(y.date).getMonth()].slice(0, 3)}</span></b><div>${y.kind === 'ev' ? '<strong>' + esc(y.t) + '</strong>' : esc(y.t)}<small class="meta" style="display:block;font-size:13px">${sub(y)}</small></div></li>`;
const fullDay = s => `${DL[wd(s)]}, ${d(s).getUTCDate()} de ${MES[d(s).getUTCMonth()]}`;

function monthGrid(all, txt) {
  const first = new Date(S.calY, S.calM, 1),
    off = (first.getDay() + 6) % 7,
    start = new Date(S.calY, S.calM, 1 - off),
    max = window.innerWidth < 600 ? 2 : 3;
  let cells = '';
  for (let k = 0; k < 42; k++) {
    const x = new Date(start);
    x.setDate(start.getDate() + k);
    const s = iso(new Date(x.getTime() - x.getTimezoneOffset() * 6e4));
    const its = sortIts(all.filter(y => y.date === s));
    const ev = its.some(y => y.kind === 'ev');
    const body = txt ? its.slice(0, max).map(y => chip(y, 1)).join('') + (its.length > max ? `<span class="more">+${its.length - max} más</span>` : '') : `<span class="dots">${its.map(y => `<i class="${y.kind}" style="background:${y.c}"></i>`).join('')}</span>`;
    cells += `<button class="${x.getMonth() !== S.calM ? 'out' : ''} ${s === iso(TODAY) ? 'today' : ''} ${s === S.selDay ? 'sel' : ''} ${ev ? 'evday' : ''}" data-day="${s}" data-drop="${s}"><span class="dn">${x.getDate()}${its.length && !txt ? `<em>${its.length}</em>` : ''}</span>${body}</button>`;
  }
  return `<div class="cal ${txt ? 'text' : ''}">${DS.map(x => `<span class="dh">${x}</span>`).join('')}${cells}</div>`;
}

function weekGrid(all, mon) {
  let cols = '';
  for (let k = 0; k < 7; k++) {
    const s = addD(mon, k),
      its = sortIts(all.filter(y => y.date === s));
    cols += `<div class="wcol ${s === iso(TODAY) ? 'today' : ''} ${s === S.selDay ? 'sel' : ''} ${its.some(y => y.kind === 'ev') ? 'evday' : ''}" data-drop="${s}"><button class="wday" data-day="${s}" data-cview="dia" aria-label="Ver el ${fullDay(s)}"><span>${DL[k].slice(0, 3)}</span><b>${d(s).getUTCDate()}</b></button><div class="wits">${its.map(y => `<button class="wit" data-ev="${y.i}"${dt(y)}>${chip(y)}</button>`).join('') || '<span class="wnone">—</span>'}</div></div>`;
  }
  return `<div class="wgrid">${cols}</div>`;
}

function dayView(all) {
  const s = S.selDay,
    its = sortIts(all.filter(y => y.date === s)),
    evs = EVENTS.map((e, i) => ({ e, i })).filter(x => x.e.date === s);
  let h = '';
  evs.forEach(({ e, i }) => {
    h += `<div class="dev" style="--c:${evCol(e)}" data-ev="${i}"><small>Día del evento</small><strong>${esc(e.name)}</strong><span class="meta">${esc(e.place || 'Lugar sin definir')} · ${e.guests} invitados</span>`;
    const sc = (e.sched || []).slice().sort((a, b) => a[0].localeCompare(b[0]));
    if (sc.length) h += `<ol class="dtl">${sc.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ol>`;
    h += `</div>`;
  });
  const tasks = its.filter(y => y.kind !== 'ev');
  h += `<h3 class="dh3">Tareas de este día</h3>` + (tasks.length ? `<ul class="dlist">${tasks.map(y => `<li data-ev="${y.i}" class="${y.kind}" style="--c:${y.c}"><i></i><div>${esc(y.t)}<small>${sub(y)}</small></div></li>`).join('')}</ul>` : '<p class="meta">No hay tareas con fecha este día.</p>');
  if (!evs.length && !tasks.length) h = '<p class="meta" style="padding:18px 0">Día libre: no hay eventos ni tareas.</p>';
  return `<div class="dview">${h}</div>`;
}

export function pCal() {
  const all = items(),
    v = S.calView || 'mes',
    txt = S.calMode === 'escrito',
    mon = addD(S.selDay, -wd(S.selDay)),
    sun = addD(mon, 6);
  let title, grid, sideH, sideIts;
  if (v === 'semana') {
    const a = d(mon), b = d(sun);
    title = a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} – ${b.getUTCDate()} de ${MES[b.getUTCMonth()]}` : `${a.getUTCDate()} ${MES[a.getUTCMonth()].slice(0, 3)} – ${b.getUTCDate()} ${MES[b.getUTCMonth()].slice(0, 3)}`;
    grid = weekGrid(all, mon);
    sideH = 'Toda la semana';
    sideIts = all.filter(y => y.date >= mon && y.date <= sun);
  } else if (v === 'dia') {
    title = cap(fullDay(S.selDay));
    grid = dayView(all);
    sideH = 'Esta semana';
    sideIts = all.filter(y => y.date >= mon && y.date <= sun);
  } else {
    title = cap(MES[S.calM]) + ' ' + S.calY;
    grid = monthGrid(all, txt);
    sideH = 'Todo el mes';
    sideIts = all.filter(y => {
      const D = d(y.date);
      return D.getFullYear() === S.calY && D.getMonth() === S.calM;
    });
  }
  sideIts.sort((a, b) => a.date.localeCompare(b.date));
  const day = all.filter(y => y.date === S.selDay);
  const unit = v === 'semana' ? 'Semana' : v === 'dia' ? 'Día' : 'Mes';
  return `<h1>Calendario</h1><p class="meta" style="margin:0 0 16px">Todo tu planning: días de evento y fechas límite de cada tarea, con el color de su evento.</p>
 <div class="calwrap${v === 'mes' ? '' : ' wide'}"><section class="card" data-tour="calendario"><div class="caltools"><div class="seg">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, n]) => `<button class="${v === k ? 'on' : ''}" data-cview="${k}">${n}</button>`).join('')}</div>${v === 'mes' ? `<div class="seg ico"><button class="${!txt ? 'on' : ''}" data-mode="puntos" aria-label="Apilado" title="Apilado"><svg viewBox="0 0 24 24"><circle cx="6" cy="7" r="2"/><circle cx="12" cy="7" r="2"/><circle cx="18" cy="7" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="12" cy="13" r="2"/><rect x="4" y="18" width="16" height="2.4" rx="1"/></svg></button><button class="${txt ? 'on' : ''}" data-mode="escrito" aria-label="Detalles" title="Detalles"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="3.2" rx="1"/><rect x="3" y="10.4" width="13" height="3.2" rx="1"/><rect x="3" y="15.8" width="16" height="3.2" rx="1"/></svg></button></div>` : ''}${S.selDay !== iso(TODAY) || v === 'mes' && (S.calM !== TODAY.getMonth() || S.calY !== TODAY.getFullYear()) ? `<button class="hoy" data-day="${iso(TODAY)}" data-cview="${v}">Hoy</button>` : ''}${EVENTS.length ? `<button class="btn caladd" data-caladd="${S.selDay}" aria-label="Nueva tarea" title="Nueva tarea">+</button>` : ''}</div>
 <div class="calhead"><button data-cal="-1" aria-label="${unit} anterior">‹</button><h2 style="margin:0">${title}</h2><button data-cal="1" aria-label="${unit} siguiente">›</button></div>
 ${grid}
 ${EVENTS.length && v !== 'dia' ? `<p class="calhint">${v === 'mes' && !txt ? 'Para mover una tarea de día, cambia a la vista Detalles o Semana y arrástrala.' : matchMedia('(pointer:coarse)').matches ? 'Mantén pulsada una tarea y arrástrala a otro día para cambiar su fecha.' : 'Arrastra una tarea a otro día para cambiar su fecha.'}</p>` : ''}<div class="legend">${EVENTS.map(e => `<span><i style="background:${evCol(e)}"></i>${esc(e.name)}</span>`).join('')}<span><i style="background:var(--card);box-shadow:0 0 0 1.5px var(--terra)"></i>Vencida</span><span><i style="background:var(--mut);opacity:.35"></i>Hecha</span><span><i style="background:var(--lavl);border:1px solid var(--lav);border-radius:2px"></i>Día de evento</span></div></section>
 <section class="card">${v !== 'dia' ? `<h2>${cap(fullDay(S.selDay))}</h2>${day.length ? `<ul class="week">${day.map(li).join('')}</ul>` : '<p class="meta">Nada este día.</p>'}<h2 style="margin-top:22px">${sideH}</h2>` : `<h2>${sideH}</h2>`}${sideIts.length ? `<ul class="week">${sideIts.map(li).join('')}</ul>` : '<p class="meta">Nada previsto.</p>'}</section></div>`;
}
