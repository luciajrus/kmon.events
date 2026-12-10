// Diálogo que aparece al invitar a alguien al equipo: confirma que le ha llegado el correo y ofrece
// también copiar el enlace, enviarlo por WhatsApp o desde el correo de quien invita.
import { esc } from '../lib/format.js';
import { S } from '../state/store.js';
import { signedIn } from '../services/account.js';
import { invite } from '../services/equipo.js';

let dlg = null, rerender = () => {};

function ensure() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'tdlg';
  dlg.className = 'tdlg';
  dlg.innerHTML = '<div id="tBody"></div><p class="meta" id="tMsg" style="min-height:1.4em" aria-live="polite"></p><button class="btn ghost" type="button" id="tClose">Cerrar</button>';
  document.body.appendChild(dlg);
  dlg.querySelector('#tClose').onclick = () => dlg.close();
  dlg.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tcopy]');
    if (!b) return;
    const txt = b.dataset.tcopy, m = dlg.querySelector('#tMsg');
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { m.textContent = 'Copiado. Pégalo donde quieras enviarlo.'; }).catch(() => { m.textContent = 'No se ha podido copiar. Mantén pulsado el enlace para copiarlo.'; });
  });
  return dlg;
}

function open(html) {
  const d = ensure();
  d.querySelector('#tBody').innerHTML = html;
  d.querySelector('#tMsg').textContent = '';
  if (!d.open) {
    try { d.showModal(); } catch { d.setAttribute('open', ''); }
  }
}

const first = n => String(n || '').trim().split(/\s+/)[0];

function shareOpts(c, link) {
  const txt = `Hola ${first(c.n)}, te invito a mi equipo de trabajo en K·mon events para organizar los eventos juntos. Únete desde este enlace: ${link}`;
  const subj = `${first(S.USER.n) || 'Te'} te invita a su equipo en K·mon events`.replace(/^Te te/, 'Te');
  const opt = (inner, attrs) => `<${attrs.startsWith('href') ? 'a' : 'button type="button"'} class="sopt" ${attrs}>${inner}</${attrs.startsWith('href') ? 'a' : 'button'}>`;
  return `<div class="sopts">${opt('<span class="sic">⧉</span><span><b>Copiar invitación</b><small>Mensaje con el enlace, listo para pegar</small></span>', `data-tcopy="${esc(txt)}"`)}${opt('<span class="sic">W</span><span><b>Enviar por WhatsApp</b><small>Abre WhatsApp con el mensaje</small></span>', `href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener"`)}${opt('<span class="sic">@</span><span><b>Enviar desde tu correo</b><small>Abre tu correo con el mensaje escrito</small></span>', `href="mailto:${encodeURIComponent(c.mail || '')}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(txt)}"`)}</div><p class="tlink">${esc(link)}</p>`;
}

// Envía (o reenvía) la invitación del colaborador c y enseña el resultado.
export async function sendTeamInvite(c) {
  if (!c || !c.mail) return;
  if (!signedIn()) {
    open(`<h2>Invitación al equipo</h2><p class="meta">Estás usando la versión de demostración, así que no se envía nada. Con tu cuenta, a <b>${esc(c.n)}</b> le llegará un correo a <b>${esc(c.mail)}</b> con un enlace para unirse a tu equipo y ver las tareas que le asignes.</p>`);
    return;
  }
  open(`<h2>Invitando a ${esc(first(c.n))}…</h2><p class="meta">Un momento, estamos preparando la invitación.</p>`);
  try {
    const j = await invite(c);
    rerender();
    if (j.estado === 'unido') return open(`<h2>${esc(first(c.n))} ya está en tu equipo</h2><p class="meta">Ya aceptó la invitación con <b>${esc(c.mail)}</b>.</p>`);
    if (j.enviado) return open(`<h2>Invitación enviada</h2><p class="meta">Le hemos enviado un correo a <b>${esc(c.mail)}</b> con un enlace para unirse a tu equipo. Si no lo ve, que mire en el correo no deseado. También puedes mandarle tú el enlace:</p>${shareOpts(c, j.link)}`);
    return open(`<h2>Envía la invitación a ${esc(first(c.n))}</h2><p class="meta">Mándale este enlace para que se una a tu equipo. Al abrirlo creará su cuenta con <b>${esc(c.mail)}</b> o entrará con la que ya tenga.</p>${shareOpts(c, j.link)}${j.motivo === 'error-envio' ? '<p class="meta">El correo automático no se ha podido enviar ahora mismo.</p>' : ''}`);
  } catch (e) {
    open(`<h2>No se ha podido invitar</h2><p class="meta">${esc(e.message)}</p>`);
  }
}

export function init(render) {
  rerender = render;
}
