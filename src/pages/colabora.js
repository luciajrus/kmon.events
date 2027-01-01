// Página "Equipos en los que colaboras": para quien ha aceptado una invitación al equipo de otra cuenta.
// Enseña, por cada equipo, quién lo organiza, su papel y las tareas que le han asignado (api/equipo.js).
import { TODAY } from '../config/constants.js';
import { d, esc, fdate } from '../lib/format.js';
import { S } from '../state/store.js';
import { EVENTS } from '../data/seed.js';

const pend = eq => eq.eventos.reduce((n, e) => n + e.tareas.filter(t => !t.hecha).length, 0);

// Aviso que lleva a esta página desde Inicio y Zona de trabajo.
export function colabBanner() {
  const L = S.COLAB || [];
  if (!L.length) return '';
  const n = L.reduce((a, eq) => a + pend(eq), 0);
  const quien = L.length === 1 ? 'el equipo de ' + esc(L[0].quien) : L.length + ' equipos';
  const ev = EVENTS.filter(e => e._shared).length;
  const parts = [ev ? ev + (ev === 1 ? ' evento compartido contigo' : ' eventos compartidos contigo') : '', n ? n + (n === 1 ? ' tarea pendiente para ti' : ' tareas pendientes para ti') : ''].filter(Boolean);
  return `<button class="colab-banner" data-page="colabora"><span><small>Colaboras en ${quien}</small><b>${parts.join(' · ') || 'Ver tu equipo'}</b></span><span class="colab-go" aria-hidden="true">›</span></button>`;
}

export function pColabora() {
  let h = S.flash ? `<div class="notebox flash">${esc(S.flash)}</div>` : '';
  S.flash = '';
  const L = S.COLAB || [];
  h += `<h1>Equipos en los que colaboras</h1><p class="meta" style="margin:0 0 18px">Los eventos que te comparten y las tareas que te han asignado.</p>`;
  if (!L.length) return h + `<section class="card"><p style="margin:0">Todavía no formas parte de ningún equipo. Cuando alguien te invite, te llegará un correo con un enlace para unirte.</p></section>`;
  L.forEach(eq => {
    const n = pend(eq);
    h += `<section class="card colab-team"><div class="colab-head"><div><small class="meta">Equipo de</small><h2>${esc(eq.quien)}</h2><p class="meta">${[eq.empresa, eq.rol ? 'Tu papel: ' + eq.rol : ''].filter(Boolean).map(esc).join(' · ')}</p></div><span class="tag ${n ? 'pend' : 'ok'}">${n ? n + ' pendiente' + (n === 1 ? '' : 's') : 'Al día'}</span></div>`;
    const sh = EVENTS.map((e, i) => ({ e, i })).filter(x => x.e._shared && x.e._shared.owner === eq.owner);
    h += `<div class="colab-ev"><h3>Eventos compartidos contigo</h3>${sh.length ? `<ul class="colab-tasks">${sh.map(({ e, i }) => `<li><span class="colab-t"><span class="colab-tt">${esc(e.name)}</span><small>${e.date ? fdate(e.date) : 'Fecha por definir'}${e.place ? ' · ' + esc(e.place) : ''}</small></span><button class="invbtn" data-ev="${i}">Abrir</button></li>`).join('')}</ul>` : `<p class="meta" style="margin:6px 0 0">Todavía no te ha compartido ningún evento. Cuando lo haga, lo verás aquí y en Eventos.</p>`}</div>`;
    if (eq.eventos.length) h += `<h3 class="colab-sub">Tus tareas</h3>`;
    eq.eventos.forEach(e => {
      h += `<div class="colab-ev"><h3>${esc(e.name)}</h3><small class="meta">${e.date ? fdate(e.date) : 'Fecha por definir'}${e.place ? ' · ' + esc(e.place) : ''}</small><ul class="colab-tasks">${e.tareas.slice().sort((a, b) => a.hecha - b.hecha || a.fecha.localeCompare(b.fecha)).map(t => {
        // Las de preparación de un evento ya celebrado no vencen: las cierra la organizadora.
        const old = !t.hecha && e.date && d(e.date) < TODAY && t.fecha <= e.date,
          late = !old && !t.hecha && t.fecha && d(t.fecha) < TODAY;
        return `<li class="${t.hecha ? 'done' : ''}"><span class="colab-t"><span class="colab-tt">${esc(t.t)}</span><small>${esc(t.area)}${t.fecha ? ' · ' + (late ? '<b class="late-txt">vencida (' + fdate(t.fecha) + ')</b>' : fdate(t.fecha)) : ''}</small></span><span class="tag ${t.hecha ? 'ok' : t.estado === 'En curso' ? '' : 'pend'}">${esc(t.estado)}</span></li>`;
      }).join('')}</ul></div>`;
    });
    h += `</section>`;
  });
  h += `<div class="notebox">Los eventos compartidos contigo los puedes abrir y editar como los tuyos; los cambios los ve todo el equipo.</div>`;
  return h;
}
