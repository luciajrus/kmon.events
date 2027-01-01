// Vista pública de la invitación con el formulario de confirmación (RSVP).
import { invCard } from '../components/ui.js';
import { stepper } from '../components/stepper.js';
import { EVENTS } from '../data/seed.js';
import { defMsg } from '../lib/domain.js';
import { TODAY } from '../config/constants.js';
import { esc, iso } from '../lib/format.js';
import { diaMes, limiteInv, pide, plazoCerrado } from '../lib/invitacion.js';
import { S } from '../state/store.js';

// Página pública (/i/<código>): la invitación llega del servidor y el invitado no necesita cuenta.
function remoteEv() {
  const G = S.guestRemote;
  if (G.state === 'loading') return { msg: '<div class="card" style="max-width:520px;margin:40px auto;text-align:center"><p class="meta">Cargando invitación…</p></div>' };
  if (G.state !== 'ok') return { msg: `<div class="card" style="max-width:520px;margin:40px auto;text-align:center"><h2>${G.state === 'gone' ? 'Esta invitación ya no existe' : 'No se ha podido abrir la invitación'}</h2><p class="meta">${G.state === 'gone' ? 'Puede que el enlace esté incompleto o que el evento se haya eliminado. Pide a quien te invitó que te lo envíe de nuevo.' : 'Revisa tu conexión y vuelve a intentarlo en un momento.'}</p>${G.state === 'gone' ? '' : '<button class="btn" onclick="location.reload()">Volver a intentarlo</button>'}</div>` };
  const v = G.ev;
  return { cerrada: v.cerrada, e: { invLim: v.invLim, invPide: v.invPide, name: v.name, invTitle: v.invTitle, date: v.date, place: v.place, invMsg: v.invMsg, invImg: v.invImg, invFmt: v.invFmt, sched: v.start ? [[v.start]] : [] } };
}

export function pGuest(i) {
  let e = EVENTS[i], cerrada = !!e && plazoCerrado(e, iso(TODAY));
  if (S.guestRemote) {
    const r = remoteEv();
    if (r.msg) return r.msg;
    e = r.e;
    cerrada = r.cerrada;
  }
  if (!e) return '<p>Esta invitación ya no existe.</p>';
  // En ordenador: a la izquierda la foto, la tarjeta y el mensaje; a la derecha el formulario. En móvil, uno debajo de otro.
  const left = `<div class="gleft">${invCard(e)}<p class="gmsg">${esc(e.invMsg || defMsg(e))}</p></div>`;
  if (S.gv.done) return `<div class="gpage">${left}<div class="gright"><div class="card" style="text-align:center"><h2>${S.gv.done === 'Sí' ? '¡Gracias, te esperamos!' : 'Gracias por avisar'}</h2><p class="meta">Tu respuesta ya ha llegado a la organizadora.</p>${S.guestOwner ? `<button class="btn" data-backapp="1">Volver a la app</button>` : ''}</div></div></div>`;
  const si = S.gv.yn === 'Sí',
    req = k => si && pide(e, k) === 2 ? ' required' : '';
  const nota = S.guestOwner ? `<p class="notebox gnote">Así lo verá tu invitado. <button class="back" data-backapp="1" style="display:inline;margin:0;color:var(--lav)">Volver a la app</button></p>` : '';
  if (cerrada) return `<div class="gpage">${nota}${left}<div class="gright"><div class="card"><h2>El plazo para responder ha terminado</h2><p class="meta">Se podía responder hasta el ${diaMes(limiteInv(e))}. Si quieres avisar, habla con quien te invitó.</p></div></div></div>`;
  return `<div class="gpage">${nota}${left}<div class="gright">
 <form class="card rsvp" id="rsvpForm"><h2>Confirma tu asistencia</h2><div class="big2"><button type="button" class="${S.gv.yn === 'Sí' ? 'on' : ''}" data-yn="Sí">Sí, asistiré</button><button type="button" class="${S.gv.yn === 'No' ? 'on' : ''}" data-yn="No">No podré ir</button></div>
 <label for="rN">Nombre</label><input id="rN" required autocomplete="given-name"><label for="rA">Apellidos</label><input id="rA" required autocomplete="family-name">
 ${pide(e, 'tel') ? `<label for="rT">Teléfono</label><input id="rT" type="tel" autocomplete="tel"${req('tel')}>` : ''}${pide(e, 'mail') ? `<label for="rM">Email</label><input id="rM" type="email" autocomplete="email"${req('mail')}>` : ''}
 ${si && pide(e, 'plus') ? `<label for="rP">¿Cuántos acompañantes vienen contigo?</label>${stepper('rP', 0, 10)}` : ''}${si && pide(e, 'menu') ? `<label for="rD">Alergias o menú especial</label><input id="rD" placeholder="p. ej. vegetariano, sin gluten">` : ''}
 ${pide(e, 'note') ? '<label for="rX">Mensaje (opcional)</label><textarea id="rX" rows="2"></textarea>' : ''}
 <p id="rsvpErr" class="rsvp-err" role="alert" hidden></p><button class="btn terra" style="width:100%;margin-top:16px;padding:14px">Enviar respuesta</button></form></div></div>`;
}

