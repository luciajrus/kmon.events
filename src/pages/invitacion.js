// Vista pública de la invitación con el formulario de confirmación (RSVP).
import { invCard } from '../components/ui.js';
import { EVENTS } from '../data/seed.js';
import { defMsg } from '../lib/domain.js';
import { esc } from '../lib/format.js';
import { S } from '../state/store.js';

export function pGuest(i) {
  const e = EVENTS[i];
  if (!e) return '<p>Esta invitación ya no existe.</p>';
  if (S.gv.done) return `<div style="max-width:520px;margin:20px auto">${invCard(e)}<div class="card" style="margin-top:16px;text-align:center"><h2>${S.gv.done === 'Sí' ? '¡Gracias, te esperamos!' : 'Gracias por avisar'}</h2><p class="meta">Tu respuesta ya ha llegado a la organizadora.</p>${S.guestOwner ? `<button class="btn" data-backapp="1">Volver a la app</button>` : ''}</div></div>`;
  return `<div style="max-width:520px;margin:20px auto">${S.guestOwner ? `<p class="notebox" style="margin-top:0">Así lo verá tu invitado. <button class="back" data-backapp="1" style="display:inline;margin:0;color:var(--lav)">Volver a la app</button></p>` : ''}${invCard(e)}<p style="text-align:center;margin:16px 0 0">${esc(e.invMsg || defMsg(e))}</p>
 <form class="card rsvp" id="rsvpForm" style="margin-top:16px"><h2>Confirma tu asistencia</h2><div class="big2"><button type="button" class="${S.gv.yn === 'Sí' ? 'on' : ''}" data-yn="Sí">Sí, asistiré</button><button type="button" class="${S.gv.yn === 'No' ? 'on' : ''}" data-yn="No">No podré ir</button></div>
 <label for="rN">Nombre</label><input id="rN" required autocomplete="given-name"><label for="rA">Apellidos</label><input id="rA" required autocomplete="family-name">
 <label for="rT">Teléfono</label><input id="rT" type="tel" autocomplete="tel"><label for="rM">Email</label><input id="rM" type="email" autocomplete="email">
 ${S.gv.yn === 'Sí' ? `<label for="rP">¿Cuántos acompañantes vienen contigo?</label><input id="rP" type="number" min="0" max="10" value="0"><label for="rD">Alergias o menú especial</label><input id="rD" placeholder="p. ej. vegetariano, sin gluten">` : ''}
 <label for="rX">Mensaje (opcional)</label><textarea id="rX" rows="2"></textarea>
 <button class="btn terra" style="width:100%;margin-top:16px;padding:14px">Enviar respuesta</button></form></div>`;
}

