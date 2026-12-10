// Invitaciones sin cuenta.
// - Organizador (con cuenta): cada evento recibe un código secreto (e.invTok) que se registra en la tabla
//   invitaciones; las respuestas que llegan por el enlace se pasan solas a la lista de invitados.
// - Invitado (sin cuenta): la página /i/<código>/... carga la invitación y envía la respuesta a través de
//   api/invitacion.js, sin acceso a la base de datos ni a ningún otro dato del organizador.
import { applyRsvp } from '../lib/domain.js';
import { EVENTS } from '../data/seed.js';
import { S } from '../state/store.js';
import { supabase } from './supabase.js';
import { signedIn } from './account.js';
import { flush, isNetworkError } from './storage.js';
import { save } from './persistence.js';

export const GUEST_PATH = /^\/i\/([a-z0-9]{20})(?:\/|$)/;

export function newToken() {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789',
    b = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(b, x => abc[x % 36]).join('');
}

let rerender = () => {};
const registered = new Set();

async function register(tokens) {
  const list = tokens.filter(t => !registered.has(t));
  if (!list.length) return;
  const { error } = await supabase.from('invitaciones').upsert(list.map(token => ({ token })), { onConflict: 'token', ignoreDuplicates: true });
  if (error) {
    console.warn('invitaciones', error.message);
    // Sin conexión no se avisa: se registra al volver internet (ver startOrganizer).
    if (isNetworkError(error)) return;
    if (!S.invErr) {
      S.invErr = true;
      rerender();
    }
    return;
  }
  list.forEach(t => registered.add(t));
  if (S.invErr) {
    S.invErr = false;
    rerender();
  }
}

// Da su código al evento si aún no lo tiene (solo con cuenta) y lo registra.
export function ensureInvTok(e) {
  // Los eventos que me comparten ya tienen el código de quien los organiza: no se registran en mi cuenta.
  if (!signedIn() || !e || e._shared) return;
  if (!e.invTok) {
    e.invTok = newToken();
    save();
  }
  if (!registered.has(e.invTok)) register([e.invTok]);
}

// Trae las respuestas nuevas, las pasa a la lista de invitados y las borra de la bandeja.
let pulling = false;
export async function pullResponses() {
  if (!signedIn() || pulling) return;
  pulling = true;
  try {
    const { data, error } = await supabase.from('respuestas_invitacion').select('id, token, datos').order('id').limit(200);
    if (error || !data || !data.length) return;
    data.forEach(r => {
      const E = EVENTS.find(e => e.invTok === r.token);
      if (E && r.datos && (r.datos.rsvp === 'Sí' || r.datos.rsvp === 'No')) applyRsvp(E, r.datos);
    });
    save();
    // Primero queda guardado en la lista; solo entonces se vacía la bandeja (si falla, se reintenta más tarde).
    if (!(await flush())) return;
    await supabase.from('respuestas_invitacion').delete().in('id', data.map(r => r.id));
    const a = document.activeElement;
    if (!(a && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) rerender();
  } finally {
    pulling = false;
  }
}

export function startOrganizer(render) {
  if (!signedIn()) return;
  rerender = render;
  let changed = false;
  EVENTS.forEach(e => {
    if (!e._shared && !e.invTok) {
      e.invTok = newToken();
      changed = true;
    }
  });
  if (changed) save();
  register(EVENTS.filter(e => !e._shared).map(e => e.invTok));
  pullResponses();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pullResponses(); });
  setInterval(() => { if (document.visibilityState === 'visible') pullResponses(); }, 60000);
  window.addEventListener('online', () => {
    register(EVENTS.filter(e => !e._shared && e.invTok).map(e => e.invTok));
    pullResponses();
  });
}

// Página pública del invitado.
export async function loadGuest(token, render) {
  rerender = render;
  S.guestRemote = { token, state: 'loading' };
  render();
  try {
    const r = await fetch('/api/invitacion?t=' + token, { headers: { Accept: 'application/json' } });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.inv) {
      S.guestRemote = { token, state: 'ok', ev: j.inv };
      const t = j.inv.invTitle || j.inv.name;
      if (t) document.title = t + ' · K·mon events';
    } else S.guestRemote = { token, state: r.status === 404 ? 'gone' : 'error' };
  } catch {
    S.guestRemote = { token, state: 'error' };
  }
  render();
}

export async function sendRsvp(r) {
  const G = S.guestRemote;
  if (!G || G.busy) return;
  G.busy = true;
  G.err = '';
  const btn = document.querySelector('#rsvpForm button:not([type])');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enviando…';
  }
  try {
    const res = await fetch('/api/invitacion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ t: G.token, ...r })
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.ok) {
      S.gv.done = r.rsvp;
      rerender();
      window.scrollTo(0, 0);
    } else G.err = j.error || 'No se ha podido enviar. Inténtalo de nuevo.';
  } catch {
    G.err = 'No se ha podido enviar. Revisa tu conexión e inténtalo de nuevo.';
  }
  G.busy = false;
  if (G.err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Enviar respuesta';
    }
    const el = document.getElementById('rsvpErr');
    if (el) {
      el.textContent = G.err;
      el.hidden = false;
    }
  }
}
