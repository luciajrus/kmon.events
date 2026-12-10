// Eventos compartidos con el equipo (tabla eventos_compartidos, ver supabase/esquema.sql apartado 9).
//
// - Quien organiza elige en Zona de trabajo > Equipo con quién comparte cada evento (e.share = ids del equipo).
//   Ese evento se sube a la tabla (además de quedarse en sus datos) con la lista de cuentas que pueden verlo.
// - Quien está en el equipo recibe esos eventos al entrar: aparecen junto a los suyos (e._shared) y los puede
//   editar; los cambios se suben a la misma fila. Nunca se guardan en sus propios datos.
// - Los cambios de los demás se traen al abrir la app, al volver a la pestaña y cada 30 segundos.
//   Si dos personas cambian el mismo evento a la vez, gana el último en guardar.
// - Sin conexión: los eventos compartidos y lo que falte por subir se guardan en este dispositivo
//   (services/storage.js, writeLocal) y se suben al volver internet.
import { EVENTS } from '../data/seed.js';
import { S } from '../state/store.js';
import { ACCOUNT, signedIn } from './account.js';
import { supabase } from './supabase.js';
import { isNetworkError, readLocal, writeLocal } from './storage.js';

const synced = new Map(); // id → texto del evento tal como está en la base de datos
const meta = new Map(); // id → miembros y equipo subidos (solo eventos propios)
let rerender = () => {}, saveBlob = () => {}, started = false, pulling = false, pushTimer = null, warned = false;

const uid = () => ACCOUNT.user && ACCOUNT.user.id;
const newId = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));

// El contenido que se comparte: el evento sin con quién se comparte ni los datos de la copia.
export function eventText(e) {
  const { share, shareId, _shared, ...rest } = e;
  return JSON.stringify(rest);
}

const fill = (e, txt) => {
  let v;
  try {
    v = JSON.parse(txt);
  } catch {
    return false;
  }
  Object.keys(e).forEach(k => {
    if (k !== 'share' && k !== 'shareId' && k !== '_shared') delete e[k];
  });
  Object.assign(e, v);
  return true;
};

export const isShared = e => !!(e && e._shared);
export const sharedWith = e => (e && Array.isArray(e.share) ? e.share : []);

// Cuentas del equipo que se han unido y con las que se comparte el evento.
const membersOf = e => sharedWith(e).map(id => S.TEAM.find(c => c.id === id)).filter(c => c && c.inv && c.inv.estado === 'unido' && c.inv.uid).map(c => c.inv.uid);
const teamSnapshot = () => S.TEAM.map(c => ({ id: c.id, n: c.n, c: c.c, rol: c.rol || '' }));

function warn(error) {
  console.warn('eventos compartidos', error && error.message);
  // Sin conexión no es un problema de configuración: se reintenta al volver (ver startSharing).
  if (isNetworkError(error)) return;
  if (!warned) {
    warned = true;
    S.shareErr = true;
    rerender();
  }
}

// ---------- Copia en el dispositivo (para trabajar sin conexión) ----------
function remember() {
  writeLocal('compartidos', {
    synced: [...synced],
    meta: [...meta],
    shared: EVENTS.filter(isShared).map(e => ({ id: e.shareId, info: e._shared, datos: eventText(e) })),
  });
}

function restore() {
  const c = readLocal('compartidos');
  if (!c) return;
  (c.synced || []).forEach(([k, v]) => synced.set(k, v));
  (c.meta || []).forEach(([k, v]) => meta.set(k, v));
  (c.shared || []).forEach(r => {
    if (EVENTS.some(x => isShared(x) && x.shareId === r.id)) return;
    const e = { shareId: r.id, _shared: r.info };
    if (fill(e, r.datos)) EVENTS.push(withDefaults(e));
  });
}

function withDefaults(e) {
  if (!e.gl) e.gl = [];
  if (!e.docs) e.docs = [];
  if (!e.insp) e.insp = [];
  if (!e.tasks) e.tasks = [];
  if (!e.vendors) e.vendors = [];
  return e;
}

// ---------- Subir cambios ----------
async function pushOwn(e) {
  const txt = eventText(e), miembros = membersOf(e), equipo = teamSnapshot();
  const m = meta.get(e.shareId) || {};
  if (synced.get(e.shareId) === txt && JSON.stringify(m.miembros) === JSON.stringify(miembros) && JSON.stringify(m.equipo) === JSON.stringify(equipo)) return;
  const row = { owner_nombre: S.USER.n || S.USER.mail || '', miembros, equipo, datos: txt };
  const { data, error } = await supabase.from('eventos_compartidos').update(row).eq('id', e.shareId).select('id');
  if (error) return warn(error);
  if (!data || !data.length) {
    const { error: e2 } = await supabase.from('eventos_compartidos').insert(Object.assign({ id: e.shareId }, row));
    if (e2) return warn(e2);
  }
  synced.set(e.shareId, txt);
  meta.set(e.shareId, { miembros, equipo, own: true });
}

async function pushMember(e) {
  const txt = eventText(e);
  if (synced.get(e.shareId) === txt) return;
  const { error } = await supabase.from('eventos_compartidos').update({ datos: txt }).eq('id', e.shareId);
  if (error) return warn(error);
  synced.set(e.shareId, txt);
}

async function push() {
  if (!signedIn()) return;
  remember();
  const jobs = [];
  EVENTS.forEach(e => {
    if (isShared(e)) jobs.push(pushMember(e));
    else if (sharedWith(e).length) {
      if (!e.shareId) {
        e.shareId = newId();
        saveBlob();
      }
      jobs.push(pushOwn(e));
    }
  });
  // Eventos propios que ya no se comparten o se han eliminado: se quitan de la tabla.
  const live = new Set(EVENTS.filter(e => !isShared(e) && sharedWith(e).length).map(e => e.shareId));
  [...meta.keys()].filter(id => meta.get(id).own && !live.has(id)).forEach(id => {
    meta.delete(id);
    synced.delete(id);
    jobs.push(supabase.from('eventos_compartidos').delete().eq('id', id).then(({ error }) => error && warn(error)));
  });
  await Promise.all(jobs);
  remember();
}

// Se llama cada vez que se guardan los eventos: sube lo que haya cambiado unos instantes después.
export function schedulePush() {
  if (!started) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 700);
}

// ---------- Traer cambios ----------
export async function pull() {
  if (!signedIn() || pulling) return;
  pulling = true;
  try {
    const { data, error } = await supabase.from('eventos_compartidos').select('id, owner_id, owner_nombre, miembros, equipo, datos, updated_by');
    if (error) return warn(error);
    if (warned) {
      warned = false;
      S.shareErr = false;
    }
    const me = uid();
    let changed = false, ownChanged = false;
    const seen = new Set();
    (data || []).forEach(r => {
      seen.add(r.id);
      if (r.owner_id === me) {
        const e = EVENTS.find(x => !isShared(x) && x.shareId === r.id);
        if (!e) return;
        const local = eventText(e), first = !synced.has(r.id);
        if (!meta.has(r.id)) meta.set(r.id, { miembros: r.miembros, equipo: r.equipo, own: true });
        // Al abrir la app gana lo de la base de datos si lo cambió otra persona; después, solo si aquí no hay cambios sin subir.
        const take = r.datos !== local && (first ? r.updated_by !== me : synced.get(r.id) === local);
        if (take && fill(e, r.datos)) {
          changed = ownChanged = true;
          synced.set(r.id, r.datos);
        } else if (first) synced.set(r.id, r.datos);
        return;
      }
      // Evento que otra persona comparte conmigo.
      const info = { owner: r.owner_id, quien: r.owner_nombre || 'Tu equipo', team: Array.isArray(r.equipo) ? r.equipo : [] };
      let e = EVENTS.find(x => isShared(x) && x.shareId === r.id);
      if (!e) {
        e = { shareId: r.id, _shared: info };
        if (fill(e, r.datos)) {
          EVENTS.push(withDefaults(e));
          synced.set(r.id, r.datos);
          changed = true;
        }
        return;
      }
      if (JSON.stringify(e._shared) !== JSON.stringify(info)) {
        e._shared = info;
        changed = true;
      }
      const local = eventText(e);
      if (r.datos !== local && synced.get(r.id) === local && fill(e, r.datos)) {
        synced.set(r.id, r.datos);
        changed = true;
      }
    });
    // Eventos que ya no me comparten.
    for (let i = EVENTS.length - 1; i >= 0; i--) {
      const e = EVENTS[i];
      if (isShared(e) && !seen.has(e.shareId)) {
        EVENTS.splice(i, 1);
        synced.delete(e.shareId);
        if (S.cur === i && S.page === 'detalle') S.page = 'eventos';
        if (S.cur >= EVENTS.length) S.cur = 0;
        changed = true;
      }
    }
    if (ownChanged) saveBlob();
    remember();
    if (changed) {
      const a = document.activeElement;
      if (!(a && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !document.querySelector('dialog[open]')) rerender();
    }
  } finally {
    pulling = false;
  }
}

export async function startSharing(render, save) {
  if (!signedIn() || started) return;
  started = true;
  rerender = render;
  saveBlob = save;
  restore();
  await pull();
  push();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pull();
    else push();
  });
  setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 30000);
  // Vuelve la conexión: primero se trae lo de los demás (sin pisar lo cambiado aquí) y luego se sube lo pendiente.
  window.addEventListener('online', () => pull().then(push));
}

// Equipo de la persona que comparte el evento (para nombres y avatares de responsables en sus tareas).
export const teamOf = e => (isShared(e) ? e._shared.team : S.TEAM);
