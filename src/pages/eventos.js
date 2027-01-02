// Página Eventos: un cartel por evento, con su color, y filtro por tipo.
import { TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { analyse, evCol, previstos } from '../lib/domain.js';
import { d, esc, fmt, quedan } from '../lib/format.js';
import { S } from '../state/store.js';

export function pEventos() {
  const types = ['Todos', ...new Set(EVENTS.map(e => e.type))];
  // Primero los que están por venir, del más cercano al más lejano; después los ya celebrados.
  const list = EVENTS.map((e, i) => ({ e, i, past: d(e.date) < TODAY })).filter(x => S.filter === 'Todos' || x.e.type === S.filter)
    .sort((a, b) => a.past - b.past || (a.past ? d(b.e.date) - d(a.e.date) : d(a.e.date) - d(b.e.date)));
  return `<h1>Eventos</h1>
 ${EVENTS.length ? `<div class="filters">${types.map(t => `<button class="chip ${t === S.filter ? 'on' : ''}" data-filter="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : '<section class="card welcome"><p>Todavía no tienes eventos.</p><button class="btn terra" data-newev="1">+ Crear mi primer evento</button></section>'}
 <div class="post">${list.map(({ e, i, past }) => {
    const A = analyse(e), D = d(e.date), n = A.miss.length + A.cerrar.length;
    return `<div class="evw${past ? ' past' : ''}" data-evw="${i}"><button class="poster" data-ev="${i}" style="--c:${evCol(e)}"><span class="pd"><b>${D.getUTCDate()}</b><span>${D.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' })}<br>${D.getUTCFullYear()}</span></span><strong>${esc(e.name)}</strong><span class="pl2">${esc(e.place || 'Lugar sin definir')}<br>${previstos(e)}${e._shared ? `<br>De ${esc(e._shared.quien.split(' ')[0])}, compartido contigo` : ''}</span></button><button class="evmore" data-evmore="${i}" aria-label="Más opciones de ${esc(e.name)}" title="Más opciones">⋯</button><p><b>${quedan(e.date)}</b>${n ? `${n} ${n === 1 ? 'cosa' : 'cosas'} por cerrar` : 'Todo listo'}, ${fmt(A.spent).replace(' ', '\u00a0')} contratados</p></div>`;
  }).join('')}</div>`;
}
