// Invitaciones al equipo de trabajo (ver api/equipo.js).
// - Quien organiza: al añadir a alguien con email se le envía la invitación; la tarjeta del equipo enseña si
//   está pendiente o si ya se ha unido (se comprueba al abrir la app y al volver a la pestaña).
// - Quien recibe la invitación: el enlace /equipo/<código> abre la pantalla de acceso con la invitación encima;
//   al entrar o crear la cuenta queda unido y ve en "Equipos en los que colaboras" las tareas que le asignan.
import { S } from '../state/store.js';
import { supabase } from './supabase.js';
import { signedIn } from './account.js';
import { getSession } from './auth.js';
import { saveTeam } from './persistence.js';
import { schedulePush } from './compartir.js';
import { readLocal, writeLocal } from './storage.js';

export const TEAM_PATH = /^\/equipo\/([a-z0-9]{32})\/?$/;
const PENDING = 'kmon-unirse';

async function call(method, body, query = '') {
  const s = signedIn() ? await getSession() : null;
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (s) headers.Authorization = 'Bearer ' + s.access_token;
  let r;
  try {
    r = await fetch('/api/equipo' + query, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('No hay conexión. Comprueba tu internet y vuelve a intentarlo.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error || 'No se ha podido completar. Inténtalo de nuevo en un momento.');
    e.status = r.status;
    throw e;
  }
  return j;
}

// ---------- Quien organiza ----------
export async function invite(c) {
  const j = await call('POST', { accion: 'invitar', colab: { id: c.id, n: c.n, rol: c.rol || '', mail: c.mail || '' } });
  c.inv = { estado: j.estado, mail: (c.mail || '').toLowerCase(), enviado: j.enviado ? new Date().toISOString() : (c.inv && c.inv.enviado) || '' };
  saveTeam();
  return j;
}

export function uninvite(id) {
  if (!signedIn()) return;
  call('POST', { accion: 'quitar', colab: id }).catch(() => {});
}

// Actualiza en el equipo quién ha aceptado ya la invitación.
let syncing = false;
export async function syncTeam(rerender) {
  if (!signedIn() || syncing || !S.TEAM.some(c => c.inv && (c.inv.estado === 'pendiente' || !c.inv.uid))) return;
  syncing = true;
  try {
    const { data, error } = await supabase.from('equipo_invitaciones').select('colab_id, estado, miembro_id, miembro_email, unido_at');
    if (error || !data) return;
    let changed = false;
    S.TEAM.forEach(c => {
      const r = data.find(x => x.colab_id === c.id);
      if (c.inv && r && r.estado === 'unido' && (c.inv.estado !== 'unido' || c.inv.uid !== r.miembro_id)) {
        c.inv = Object.assign({}, c.inv, { estado: 'unido', uid: r.miembro_id || '', cuenta: r.miembro_email || '', unido: r.unido_at || '' });
        changed = true;
      }
    });
    if (changed) {
      saveTeam();
      // Quien se acaba de unir ya puede recibir los eventos que le habías marcado.
      schedulePush();
      const a = document.activeElement;
      if (!(a && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) rerender();
    }
  } finally {
    syncing = false;
  }
}

export function startTeam(rerender) {
  if (!signedIn()) return;
  syncTeam(rerender);
  loadMyTeams(rerender);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncTeam(rerender);
      loadMyTeams(rerender);
    }
  });
}

// ---------- Quien recibe la invitación ----------
export function rememberInvite(token) {
  try {
    localStorage.setItem(PENDING, token);
  } catch {}
}

export function pendingInvite() {
  try {
    const t = localStorage.getItem(PENDING) || '';
    return /^[a-z0-9]{32}$/.test(t) ? t : '';
  } catch {
    return '';
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(PENDING);
  } catch {}
}

export const readInvite = token => call('GET', null, '?t=' + token).then(j => j.inv);

export const createInvitedAccount = (token, nombre, password) => call('POST', { accion: 'crear-cuenta', t: token, nombre, password });

// Se llama al entrar en la app: si había una invitación pendiente, la acepta.
export async function acceptPending() {
  const t = pendingInvite();
  if (!t || !signedIn()) return null;
  try {
    const j = await call('POST', { accion: 'aceptar', t });
    forgetInvite();
    return { ok: true, quien: j.quien };
  } catch (e) {
    if (e.status === 404 || e.status === 409 || e.status === 400) forgetInvite();
    return { ok: false, error: e.message };
  }
}

let loadingTeams = false;
export async function loadMyTeams(rerender) {
  if (!signedIn() || loadingTeams) return;
  loadingTeams = true;
  try {
    const j = await call('GET', null, '?accion=mis-equipos');
    const before = JSON.stringify(S.COLAB || []);
    S.COLAB = j.equipos || [];
    writeLocal('colabora', S.COLAB);
    if (JSON.stringify(S.COLAB) !== before) rerender();
  } catch {
    // Sin servidor o sin la tabla todavía: se enseña lo último guardado en este dispositivo (o nada).
    const c = readLocal('colabora');
    if (!(S.COLAB && S.COLAB.length) && Array.isArray(c) && c.length) {
      S.COLAB = c;
      rerender();
    }
  } finally {
    loadingTeams = false;
  }
}
