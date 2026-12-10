// Pantallas de registro y acceso (solo cuando Supabase está conectado):
// crear cuenta, entrar, revisa tu correo, recuperar contraseña y contraseña nueva.
import { esc } from '../lib/format.js';
import { authError, resendConfirmation, sendPasswordReset, setNewPassword, signIn, signUp } from '../services/auth.js';
import { createInvitedAccount } from '../services/equipo.js';

// inv: invitación al equipo de trabajo abierta desde /equipo/<código> (ver services/equipo.js).
const A = { view: 'entrar', mail: '', err: '', busy: false, onReady: null, inv: null };

export function setInvite(inv) {
  A.inv = inv;
  if (inv && inv.email) A.mail = inv.email;
}

const invBox = () => {
  const i = A.inv;
  if (!i || !['crear', 'entrar'].includes(A.view)) return '';
  return `<div class="auth-invite"><small>Invitación al equipo de trabajo</small><p><b>${esc(i.quien)}</b>${i.empresa ? ' (' + esc(i.empresa) + ')' : ''} te ha invitado a su equipo${i.rol ? ' como <b>' + esc(i.rol) + '</b>' : ''}.</p><p class="auth-invite-sub">${A.view === 'crear' ? 'Crea tu cuenta para unirte. Es gratis.' : 'Entra con tu cuenta para unirte.'}</p></div>`;
};

const side = `<aside class="auth-side">
  <div class="auth-brand"><img class="auth-k" src="/kmon-k-sola.png" alt="K·mon events"></div>
  <div class="auth-pitch">
    <h2>Organiza cualquier evento sin olvidar ningún detalle.</h2>
    <p>Checklist, invitados, proveedores, presupuesto, calendario y equipo en un mismo sitio. Kmon te dice qué necesitas y qué te falta.</p>
    <ul class="auth-list"><li><span>Boda Marta y Javier</span><em class="warm">faltan 3 tareas</em></li><li><span>Kick-off de empresa</span><em>todo listo</em></li><li><span>Cumpleaños de Carmen</span><em>12 invitados confirmados</em></li></ul>
  </div>
  <small class="auth-copy">© ${new Date().getFullYear()} Kmon</small>
</aside>`;

const tabs = on => `<div class="auth-tabs" role="tablist"><button type="button" role="tab" aria-selected="${on === 'crear'}" class="${on === 'crear' ? 'on' : ''}" data-aview="crear">Crear cuenta</button><button type="button" role="tab" aria-selected="${on === 'entrar'}" class="${on === 'entrar' ? 'on' : ''}" data-aview="entrar">Entrar</button></div>`;

const pass = (id, auto) => `<div class="auth-pass"><input id="${id}" type="password" required minlength="8" autocomplete="${auto}"><button type="button" data-showpass="${id}" aria-label="Mostrar contraseña">Mostrar</button></div>`;

const err = () => A.err ? `<p class="auth-err" role="alert">${esc(A.err)}</p>` : '';
const btn = t => `<button class="auth-btn" type="submit" ${A.busy ? 'disabled' : ''}>${A.busy ? 'Un momento…' : t}</button>`;

function form() {
  const v = A.view;
  if (v === 'crear') return `<form class="auth-form" data-auth="crear" novalidate>${tabs('crear')}
    <h1>Crea tu cuenta</h1><p class="auth-sub">Empiezas con el plan Starter, gratis.</p>
    <label for="aName">Nombre</label><input id="aName" required autocomplete="name" maxlength="80" value="${esc(A.inv && A.inv.nombre || '')}">
    <label for="aMail">Correo electrónico</label><input id="aMail" type="email" required autocomplete="email" value="${esc(A.mail)}"${A.inv ? ' readonly' : ''}>
    <small class="auth-hint">${A.inv ? 'Es el correo al que te llegó la invitación. Será tu usuario y no se podrá cambiar.' : 'Será tu usuario. No se podrá cambiar más adelante.'}</small>
    <label for="aPass">Contraseña</label>${pass('aPass', 'new-password')}
    <small class="auth-hint">Mínimo 8 caracteres.</small>
    <label class="auth-check"><input type="checkbox" id="aTerms" required><span>Acepto las condiciones de uso y la política de privacidad.</span></label>
    ${err()}${btn('Crear cuenta')}
    <p class="auth-foot">Puedes probar 7 días gratis cualquier plan de pago, una sola vez por correo.</p></form>`;
  if (v === 'entrar') return `<form class="auth-form" data-auth="entrar" novalidate>${tabs('entrar')}
    <h1>Hola de nuevo</h1><p class="auth-sub">Entra para seguir con tus eventos.</p>
    <label for="aMail">Correo electrónico</label><input id="aMail" type="email" required autocomplete="email" value="${esc(A.mail)}">
    <div class="auth-row"><label for="aPass">Contraseña</label><button type="button" class="auth-link" data-aview="clave">¿Has olvidado tu contraseña?</button></div>${pass('aPass', 'current-password')}
    <label class="auth-check"><input type="checkbox" id="aRemember" checked><span>Mantener la sesión iniciada</span></label>
    ${err()}${btn('Entrar')}
    <p class="auth-foot">¿Todavía no tienes cuenta? <button type="button" class="auth-link strong" data-aview="crear">Crear cuenta</button></p></form>`;
  if (v === 'correo') return `<div class="auth-form auth-center">
    <svg class="auth-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="8" y="14" width="48" height="36" rx="2"/><path d="M8 16l24 19 24-19"/></svg>
    <h1>Revisa tu correo</h1><p>Te hemos enviado un enlace a <b>${esc(A.mail)}</b> para confirmar tu cuenta.</p>
    <p class="auth-sub">Si no lo ves en unos minutos, mira en la carpeta de correo no deseado.</p>
    ${err()}<button type="button" class="auth-btn ghost" data-resend="1" ${A.busy ? 'disabled' : ''}>${A.busy ? 'Un momento…' : 'Reenviar el correo'}</button>
    <button type="button" class="auth-link strong" data-aview="entrar">Volver a Entrar</button></div>`;
  if (v === 'clave') return `<form class="auth-form" data-auth="clave" novalidate>
    <button type="button" class="auth-link auth-back" data-aview="entrar">‹ Volver a Entrar</button>
    <h1>Recuperar contraseña</h1><p class="auth-sub">Escribe el correo con el que te registraste y te enviaremos un enlace para crear una contraseña nueva.</p>
    <label for="aMail">Correo electrónico</label><input id="aMail" type="email" required autocomplete="email" value="${esc(A.mail)}">
    ${err()}${btn('Enviar enlace')}
    <div class="auth-note">Al abrir el enlace podrás escribir la contraseña nueva. Tu correo y tus eventos no cambian.</div></form>`;
  if (v === 'clave-enviada') return `<div class="auth-form auth-center">
    <svg class="auth-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="8" y="14" width="48" height="36" rx="2"/><path d="M8 16l24 19 24-19"/></svg>
    <h1>Revisa tu correo</h1><p>Si hay una cuenta con <b>${esc(A.mail)}</b>, te llegará un enlace para crear una contraseña nueva.</p>
    <button type="button" class="auth-link strong" data-aview="entrar">Volver a Entrar</button></div>`;
  if (v === 'nueva') return `<form class="auth-form" data-auth="nueva" novalidate>
    <h1>Contraseña nueva</h1><p class="auth-sub">Escribe la contraseña que quieres usar a partir de ahora.</p>
    <label for="aPass">Contraseña nueva</label>${pass('aPass', 'new-password')}
    <small class="auth-hint">Mínimo 8 caracteres.</small>
    ${err()}${btn('Guardar y entrar')}</form>`;
  return `<div class="auth-form auth-center"><p class="auth-sub">Cargando…</p></div>`;
}

export function renderAuth() {
  document.body.classList.add('authview');
  document.title = 'K·mon events';
  const m = document.getElementById('main');
  m.innerHTML = `<div class="auth auth-${A.view}">${side}<section class="auth-main"><div class="auth-col"><div class="brandmark auth-mark" aria-hidden="true"><span class="bw"><i class="kk"></i>·mon</span><span class="be">events</span></div>${invBox()}${form()}</div></section></div>`;
}

export function showAuth(view, onReady, msg) {
  if (view) A.view = view;
  if (onReady) A.onReady = onReady;
  A.err = msg || '';
  A.busy = false;
  renderAuth();
}

export function hideAuth() {
  document.body.classList.remove('authview');
  document.title = 'K·mon events';
}

const go = view => {
  const mailEl = document.getElementById('aMail');
  if (mailEl) A.mail = mailEl.value.trim();
  A.view = view;
  A.err = '';
  renderAuth();
  const f = document.querySelector('.auth-form input:not([type=checkbox])');
  if (f && !f.value) f.focus();
};

const fail = (e, msg) => {
  A.busy = false;
  A.err = msg || authError(e);
  renderAuth();
};

const mailOk = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);

async function submit(kind) {
  const v = id => (document.getElementById(id)?.value || '').trim();
  const mail = v('aMail').toLowerCase();
  if (mail) A.mail = mail;
  if (kind === 'crear') {
    const nombre = v('aName'), pw = document.getElementById('aPass').value;
    if (!nombre) return fail(null, 'Escribe tu nombre.');
    if (!mailOk(mail)) return fail(null, 'Revisa el correo: parece que no está bien escrito.');
    if (pw.length < 8) return fail(null, 'La contraseña tiene que tener al menos 8 caracteres.');
    if (!document.getElementById('aTerms').checked) return fail(null, 'Para crear la cuenta tienes que aceptar las condiciones de uso y la política de privacidad.');
    A.busy = true; A.err = ''; renderAuth();
    if (A.inv && A.inv.token && A.inv.estado === 'pendiente') {
      // Invitación al equipo: la cuenta se crea ya confirmada con el correo de la invitación y entra al momento.
      try {
        await createInvitedAccount(A.inv.token, nombre, pw);
        const s = await signIn(A.inv.email, pw, true);
        A.onReady && A.onReady(s);
      } catch (e) {
        if (e.status === 409) { A.busy = false; A.view = 'entrar'; A.err = e.message; renderAuth(); return; }
        fail(null, e.message);
      }
      return;
    }
    try {
      const r = await signUp({ nombre, email: mail, password: pw });
      if (r === 'confirmar') { A.busy = false; A.view = 'correo'; renderAuth(); }
      else A.onReady && A.onReady(r);
    } catch (e) { fail(e); }
    return;
  }
  if (kind === 'entrar') {
    const pw = document.getElementById('aPass').value, rem = document.getElementById('aRemember').checked;
    if (!mailOk(mail) || !pw) return fail(null, 'Escribe tu correo y tu contraseña.');
    A.busy = true; A.err = ''; renderAuth();
    try {
      const s = await signIn(mail, pw, rem);
      A.onReady && A.onReady(s);
    } catch (e) { fail(e); }
    return;
  }
  if (kind === 'clave') {
    if (!mailOk(mail)) return fail(null, 'Revisa el correo: parece que no está bien escrito.');
    A.busy = true; A.err = ''; renderAuth();
    try {
      await sendPasswordReset(mail);
      A.busy = false; A.view = 'clave-enviada'; renderAuth();
    } catch (e) { fail(e); }
    return;
  }
  if (kind === 'nueva') {
    const pw = document.getElementById('aPass').value;
    if (pw.length < 8) return fail(null, 'La contraseña tiene que tener al menos 8 caracteres.');
    A.busy = true; A.err = ''; renderAuth();
    try {
      await setNewPassword(pw);
      A.onReady && A.onReady(null);
    } catch (e) { fail(e); }
  }
}

export function init() {
  document.addEventListener('click', ev => {
    if (!document.body.classList.contains('authview')) return;
    const b = ev.target.closest('[data-aview],[data-showpass],[data-resend]');
    if (!b) return;
    if (b.dataset.aview) return go(b.dataset.aview);
    if (b.dataset.showpass) {
      const i = document.getElementById(b.dataset.showpass), show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      b.textContent = show ? 'Ocultar' : 'Mostrar';
      b.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      return;
    }
    if (b.dataset.resend) {
      A.busy = true; A.err = ''; renderAuth();
      resendConfirmation(A.mail).then(() => { A.busy = false; A.err = ''; renderAuth(); const p = document.querySelector('.auth-sub'); if (p) p.textContent = 'Te lo hemos vuelto a enviar. Puede tardar un par de minutos.'; }).catch(e => fail(e));
    }
  });
  document.addEventListener('submit', ev => {
    const f = ev.target.closest('[data-auth]');
    if (!f) return;
    ev.preventDefault();
    if (!A.busy) submit(f.dataset.auth);
  });
}
