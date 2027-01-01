// Piezas de interfaz reutilizables: avatares, etiquetas, tarjeta de invitación y aviso de función bloqueada por plan.
import { COL } from '../config/constants.js';
import { evCol, PL, invTitle, who } from '../lib/domain.js';
import { d, esc, ini } from '../lib/format.js';
import { diaMes, limiteInv, lugarInv } from '../lib/invitacion.js';

export const av = (id, big) => {
  const c = who(id);
  return c ? `<span class="av ${big ? 'big' : ''}" style="background:${c.c}" title="${esc(c.n)}">${esc(ini(c.n))}</span>` : '';
};

export function lockCard(need, what) {
  return `<div class="card lock"><div class="lk"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div><h2>${what}</h2><p class="meta">Disponible desde el plan <b>${need}</b>. Ahora tienes ${PL().n}.</p><button class="btn" data-scrollplans="1">Ver planes</button></div>`;
}

export const pill = e => `<span class="tag" style="color:${evCol(e)}">${esc(e.type)}</span>`;

export const invCard = e => `<div class="inv">${e.invImg ? `<img class="cover${e.invFmt ? ' fmt-' + esc(e.invFmt) : ''}" src="${esc(e.invImg)}" alt="">` : ''}<div class="k">Estás invitado a</div><h3>${esc(invTitle(e))}</h3><p class="when">${d(e.date).toLocaleDateString('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})}</p><p>${esc(lugarInv(e) || 'Lugar por confirmar')}</p>${e.sched && e.sched[0] ? `<p class="meta">A partir de las ${esc(e.sched[0][0])}</p>` : ''}${limiteInv(e) ? `<p class="meta">Responde hasta el ${diaMes(limiteInv(e))}</p>` : ''}</div>`;


// Lista de lo que falta (ver analyse): qué es, de qué área y cuánto hace que venció o cuánto queda.
export const missList = ms => `<ul class="pl">${ms.map(m => {
  const [a, b = ''] = m.s.split(' · ');
  return `<li class="${m.hi ? 'hi' : ''}"><span>${esc(m.t)}</span><small>${esc(a)}</small><em>${esc(/^ven/.test(b) ? b.replace('vencida hace', 'hace').replace('vence en', 'en').replace('en 0 días', 'hoy').replace(/\b1 días/, '1 día') : '')}</em></li>`;
}).join('')}</ul>`;
