// Página Eventos: todas las tarjetas de eventos con filtro por tipo.
import { pill } from '../components/ui.js';
import { COL, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { evCol, analyse, prog } from '../lib/domain.js';
import { d, days, esc, fdate, fmt } from '../lib/format.js';
import { S } from '../state/store.js';

export function pEventos() {
  const types = ['Todos', ...new Set(EVENTS.map(e => e.type))];
  const list = EVENTS.map((e, i) => ({
    e,
    i
  })).filter(x => S.filter === 'Todos' || x.e.type === S.filter).sort((a, b) => d(a.e.date) - d(b.e.date));
  return `<h1>Eventos</h1><p class="meta" style="margin:0">Todos tus eventos, del más cercano al más lejano.${EVENTS.length ? ' Para eliminar uno, mantén pulsada su tarjeta o usa el botón ⋯.' : ''}</p>
 <div class="filters">${types.map(t => `<button class="chip ${t === S.filter ? 'on' : ''}" data-filter="${t}">${t}</button>`).join('')}</div>
 ${EVENTS.length ? '' : '<section class="card welcome"><p>Todavía no tienes eventos.</p><button class="btn terra" data-newev="1">+ Crear mi primer evento</button></section>'}
 <div class="evgrid">${list.map(({
    e,
    i
  }) => {
    const A = analyse(e),
      p = prog(e),
      L = days(d(e.date), TODAY);
    return `<div class="evw" data-evw="${i}"><button class="evc" data-ev="${i}"><div class="band" style="background:${evCol(e)}"></div><div class="in">${pill(e)}${e._shared ? `<span class="tag shtag">De ${esc(e._shared.quien.split(' ')[0])}</span>` : ''}<b>${esc(e.name)}</b><span class="meta" style="font-size:14px">${fdate(e.date)} · ${e.guests} invitados</span><span class="meta" style="font-size:14px">${esc(e.place || 'Lugar sin definir')}</span><div class="bar" style="margin-top:8px"><i class="${p < 50 ? 'lo' : ''}" style="width:${p}%"></i></div><div class="row2"><span style="font-size:14px">${p}% preparado</span><span class="tag ${A.miss.some(m => m.hi) ? 'late' : ''}">${A.miss.length ? A.miss.length + ' pendientes' : 'Todo listo'}</span></div><span class="meta" style="font-size:13px">${L >= 0 ? 'Faltan ' + L + ' días' : 'Ya celebrado'} · gastado ${fmt(A.spent)}</span></div></button><button class="evmore" data-evmore="${i}" aria-label="Más opciones de ${esc(e.name)}" title="Más opciones">⋯</button></div>`;
  }).join('')}</div>`;
}

