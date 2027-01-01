// Página Mi cuenta: perfil, plan, uso, usuarios, ajustes y cambio de plan (con prueba gratis única por correo).
import { GEAR, LOCK, LOGOUT, TOUR, TRASH, USERIC } from '../components/icons.js';
import { av } from '../components/ui.js';
import { PLANS } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { PL, activeEv, rank, storageUsed } from '../lib/domain.js';
import { esc, fdate, ini, kb, lim, price } from '../lib/format.js';
import { S } from '../state/store.js';
import { signedIn } from '../services/account.js';

export function pCuenta() {
  const P = PL(),
    ae = activeEv(),
    used = storageUsed(),
    maxG = Math.max(0, ...EVENTS.map(e => e.gl.length));
  const tr = S.USER.trial && S.USER.trial.plan === P.k ? S.USER.trial : null;
  let h = S.flash ? `<div class="notebox flash">${esc(S.flash)}</div>` : '';
  S.flash = '';
  if (S.acctView === 'planes') {
    h += `<button class="back" data-acct="main">‹ Mi cuenta</button><h1>Cambiar plan</h1><p class="meta" style="margin:0">Precios al mes. Cada plan incluye todo lo del anterior.</p>
  <div class="trialnote ${S.USER.trialUsed ? 'used' : ''}">${S.USER.trialUsed ? `Ya has usado tu semana gratis${PLANS.some(x => x.k === S.USER.trialUsed.plan) ? ` (${esc(PLANS.find(x => x.k === S.USER.trialUsed.plan).n)}, desde el ${fdate(S.USER.trialUsed.date)})` : ''}. Con el correo ${esc(S.USER.mail)} no se puede volver a pedir, aunque elimines la cuenta y la abras de nuevo.` : `Puedes probar gratis durante 7 días cualquier plan de pago. Solo hay una prueba por correo electrónico.`}</div>
  <div class="plans">${PLANS.map((x, i) => {
      const cur = x.k === P.k;
      let btns;
      if (cur) btns = `<button class="btn ghost" disabled>${tr ? 'Prueba gratis activa' : 'Tu plan actual'}</button>`;else if (!x.price) btns = `<button class="btn ghost" data-plan="starter">Pasar a Starter</button>`;else btns = (S.USER.trialUsed ? '' : `<button class="btn terra" data-trial="${x.k}">Probar 7 días gratis</button>`) + `<button class="btn ${S.USER.trialUsed ? x.top ? 'terra' : '' : 'ghost'}" data-plan="${x.k}">${i > rank() ? 'Contratar' : 'Cambiar a'} ${x.n}</button>`;
      return `<div class="plan ${x.top ? 'hot' : ''} ${cur ? 'cur' : ''}">${x.top ? '<span class="ribbon">El más elegido</span>' : ''}<h3>${x.n}</h3><div class="pr">${x.price ? `<b>${price(x.price)}</b><span>/mes</span>` : '<b>Gratis</b>'}</div><p class="meta">${x.who}</p>${btns}
   ${i ? `<p class="plusline">Todo lo de ${PLANS[i - 1].n}, más:</p>` : ''}<ul>${x.inc.map(f => `<li>${f}</li>`).join('')}</ul>${x.no ? `<ul class="nol">${x.no.map(f => `<li>${f}</li>`).join('')}</ul>` : ''}</div>`;
    }).join('')}</div>
  <div class="notebox">${signedIn() ? 'Los pagos todavía no están conectados: aquí no se cobra nada.' : 'Prototipo: aquí no se cobra nada.'} Sirve para ver cómo cambia la app con cada plan.</div>`;
    return h;
  }
  const meter = (l, v, max, txt) => {
    const pc = max === Infinity ? Math.min(100, v ? 8 : 0) : Math.min(100, Math.round(v / (max || 1) * 100));
    return `<div class="meter"><div class="mh"><span>${l}</span><b>${txt}</b></div><div class="bar"><i style="width:${max === 0 ? 0 : pc}%;background:${max !== Infinity && v >= max ? 'var(--terra)' : 'var(--lav)'}"></i></div></div>`;
  };
  h += `<h1>Mi cuenta</h1>
 <div class="two" style="margin-top:14px"><section class="card"><div style="display:flex;gap:14px;align-items:center"><span class="av big" style="background:var(--lav);width:64px;height:64px;font-size:24px">${esc(ini(S.USER.n || 'L'))}</span><div style="flex:1"><b style="font-family:var(--ft);font-size:24px">${esc(S.USER.n || 'Sin nombre')}</b><small class="meta" style="display:block">${esc(S.USER.empresa || (signedIn() ? '' : 'Organizadora de eventos'))}</small><small class="meta" style="display:block;overflow-wrap:anywhere">${LOCK} ${esc(S.USER.mail)}</small></div></div>
  <div class="planbadge"><div><span class="meta">Tu plan</span><b>${P.n}</b><span class="meta">${tr ? 'Prueba gratis hasta el ' + fdate(tr.until) : P.price ? price(P.price) + ' al mes' : 'Gratis'}</span></div></div></section>
  <section class="card"><h2>Lo que estás usando</h2>
  ${meter('Eventos activos', ae, P.ev, ae + ' de ' + lim(P.ev))}
  ${meter('Miembros del equipo, sin contarte a ti', P.team ? S.TEAM.length : 0, P.team, P.team ? S.TEAM.length + ' de ' + P.team : 'No incluido')}
  ${meter('Invitados por evento (el más grande)', maxG, P.guests, maxG + (P.guests === Infinity ? ' · ilimitados' : ' de ' + P.guests))}
  ${meter('Almacenamiento', used, P.gb * 1e9, kb(used) + ' de ' + (P.gb < 1 ? P.gb * 1000 + ' MB' : P.gb + ' GB'))}</section></div>
  <section class="card" style="margin-top:20px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Usuarios de tu cuenta</h2>${P.team ? `<button class="edbtn" data-wadd="1">+ Añadir usuario</button>` : ''}</div>
  <div class="gl"><div><b>${esc(S.USER.n || 'Tú')}</b><small>${esc(S.USER.mail)}</small></div><span class="tag" style="color:var(--lav)">Propietaria</span></div>
  ${P.team ? S.TEAM.map(c => `<div class="gl"><div style="display:flex;gap:10px;align-items:center">${av(c.id)}<div><b>${esc(c.n)}</b><small>${esc(c.mail || 'Sin email')}</small></div></div><span class="tag">${esc(c.rol || 'Colaborador')}</span></div>`).join('') + (S.TEAM.length > P.team ? `<p class="meta" style="color:var(--terra)">Tienes ${S.TEAM.length} miembros y tu plan permite ${P.team}.${P.k === 'agency' ? ' Puedes añadir usuarios extra con coste adicional.' : ''}</p>` : '') : `<p class="meta">Tu plan es de un solo usuario. Para trabajar en equipo necesitas Professional o Agency.</p>`}</section>
  <section class="card settings" style="margin-top:20px"><h2>Ajustes</h2>
   <button class="setrow" data-acct="planes">${GEAR}<span><b>Cambiar plan</b><small>Ahora tienes ${P.n}${S.USER.trialUsed ? '' : ' · prueba gratis disponible'}</small></span><i>›</i></button>
   <button class="setrow" data-uedit="1">${USERIC}<span><b>Datos de la cuenta</b><small>Nombre y empresa. El correo de registro no se puede cambiar.</small></span><i>›</i></button>
   <button class="setrow" data-tourstart="1">${TOUR}<span><b>Ver el recorrido</b><small>Un paseo por la web con una boda de ejemplo.</small></span><i>›</i></button>
   ${signedIn() ? `<button class="setrow" data-logout="1">${LOGOUT}<span><b>Cerrar sesión</b><small>Sales de Kmon en este dispositivo. Tus datos quedan guardados en tu cuenta.</small></span><i>›</i></button>` : ''}
   <button class="setrow danger2" data-udel="1">${TRASH}<span><b>Eliminar cuenta</b><small>El correo queda registrado y no podrá volver a usar la prueba gratis.</small></span><i>›</i></button>
  </section>`;
  return h;
}

