// Adaptador de almacenamiento.
// Sin cuenta (modo demostración) guarda los datos en el navegador (localStorage), igual que el prototipo.
// Con cuenta (Supabase) guarda cada clave en la tabla app_data de ese usuario: al entrar se cargan todas
// en memoria y cada cambio se sube a la base de datos unos instantes después.
// Además, con cuenta se guarda una copia en este dispositivo (services/localCopy.js) para trabajar sin conexión:
//  - cada cambio se escribe enseguida en el dispositivo y queda "pendiente" hasta que la nube lo confirma;
//  - si no hay conexión, se reintenta solo (cada vez más espaciado) y en cuanto vuelve internet;
//  - al entrar, lo pendiente del dispositivo manda sobre la copia de la nube y se sube;
//  - sin conexión se puede entrar con la última copia guardada en el dispositivo.
// La interfaz es siempre la misma: getItem(clave), setItem(clave, valor), removeItem(clave).
// Ver docs/ARQUITECTURA.md.
import { supabase } from './supabase.js';
import * as local from './localCopy.js';

const memory = new Map();

function safeLocalStorage() {
  try {
    const k = '__test__';
    window.localStorage.setItem(k, k);
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

const ls = safeLocalStorage();

// Modo nube
// { userId, cache: Map, dirty: Set (claves por subir), timers: Map, extra: Map, offline, failing }
let cloud = null;
const listeners = new Set();
export const onSyncError = fn => listeners.add(fn);
const statusListeners = new Set();
export const onSyncStatus = fn => statusListeners.add(fn);

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

// Errores de red (sin conexión, servidor inalcanzable), a diferencia de un error de la base de datos.
export function isNetworkError(e) {
  if (!online()) return true;
  if (!e) return false;
  if (e.status === 0 || e.name === 'AuthRetryableFetchError' || e.name === 'TypeError') return true;
  return /failed to fetch|network|load failed|fetch failed|networkerror|timed? ?out/i.test(String(e.message || e));
}

export function syncStatus() {
  if (!cloud) return null;
  return { pending: cloud.dirty.size, offline: cloud.offline || !online(), failing: cloud.failing };
}
const emit = () => {
  const st = syncStatus();
  statusListeners.forEach(fn => {
    try {
      fn(st);
    } catch {}
  });
};

export async function useCloud(userId) {
  const saved = await local.loadAll(userId).catch(() => new Map());
  let rows = null, err = null;
  // Sin conexión ni se intenta; con una conexión muy mala se espera como mucho 10 segundos.
  if (!online()) err = new Error('Sin conexión');
  else {
    try {
      const q = supabase.from('app_data').select('key, value').eq('user_id', userId);
      const slow = new Promise((_, no) => setTimeout(() => no(new Error('network timeout')), saved.size ? 10000 : 30000));
      const { data, error } = await Promise.race([q, slow]);
      if (error) err = error;
      else rows = data || [];
    } catch (e) {
      err = e;
    }
  }
  const extra = new Map(), recs = new Map();
  saved.forEach((r, k) => (k.startsWith('#') ? extra.set(k, r && r.v) : recs.set(k, r || {})));
  // Sin conexión y sin copia en este dispositivo no se puede abrir la cuenta.
  if (!rows && !recs.size) throw err;
  const cache = new Map(), dirty = new Set();
  if (rows) {
    rows.forEach(r => cache.set(r.key, r.value));
    // La copia de la nube se guarda en el dispositivo (solo lo que no esté pendiente de subir).
    rows.forEach(r => {
      const mine = recs.get(r.key);
      if (!(mine && mine.dirty) && !(mine && !mine.del && mine.v === r.value)) local.put(userId, r.key, { v: r.value, dirty: false });
    });
    recs.forEach((r, k) => {
      if (!r.dirty && !cache.has(k)) local.put(userId, k, null);
    });
  } else {
    recs.forEach((r, k) => {
      if (!r.del) cache.set(k, r.v);
    });
  }
  // Lo que se cambió en este dispositivo y no llegó a subirse manda sobre la nube.
  recs.forEach((r, k) => {
    if (!r.dirty) return;
    if (r.del) cache.delete(k);
    else cache.set(k, r.v);
    dirty.add(k);
  });
  cloud = { userId, cache, dirty, timers: new Map(), extra, offline: !rows && isNetworkError(err), failing: !rows, tries: 0, retry: null };
  if (dirty.size) {
    if (rows) setTimeout(pushAll, 0);
    else scheduleRetry();
  } else if (!rows) scheduleRetry();
  emit();
}

// ¿Se ha entrado con la copia del dispositivo porque no había conexión?
export const startedOffline = () => !!(cloud && cloud.offline);

// Datos propios del dispositivo que no se suben (por ejemplo, el perfil para poder entrar sin conexión).
export const readLocal = name => (cloud ? cloud.extra.get('#' + name) : undefined);
export function writeLocal(name, value) {
  if (!cloud) return;
  cloud.extra.set('#' + name, value);
  local.put(cloud.userId, '#' + name, { v: value });
}

async function push(key) {
  if (!cloud || !cloud.dirty.has(key)) return true;
  const c = cloud, del = !c.cache.has(key), value = c.cache.get(key);
  let error = null;
  try {
    const r = del
      ? await supabase.from('app_data').delete().eq('user_id', c.userId).eq('key', key)
      : await supabase.from('app_data').upsert({ user_id: c.userId, key, value, updated_at: new Date().toISOString() });
    error = r.error;
  } catch (e) {
    error = e;
  }
  if (error) {
    c.offline = isNetworkError(error);
    c.failing = true;
    if (!c.offline) listeners.forEach(fn => fn(error));
    scheduleRetry();
    emit();
    return false;
  }
  // Solo queda como subido si no ha cambiado mientras se subía.
  if (del ? !c.cache.has(key) : c.cache.get(key) === value) {
    c.dirty.delete(key);
    local.put(c.userId, key, del ? null : { v: value, dirty: false });
  }
  c.offline = false;
  if (!c.dirty.size) {
    c.failing = false;
    c.tries = 0;
  }
  emit();
  return true;
}

function pushAll() {
  if (!cloud) return Promise.resolve(true);
  clearTimeout(cloud.retry);
  cloud.retry = null;
  const keys = [...cloud.dirty];
  keys.forEach(k => {
    clearTimeout(cloud.timers.get(k));
    cloud.timers.delete(k);
  });
  return Promise.all(keys.map(push)).then(r => r.every(Boolean));
}

// Reintentos cada vez más espaciados (3 s, 10 s, 30 s y luego cada minuto) mientras quede algo por subir.
const DELAYS = [3000, 10000, 30000, 60000];
function scheduleRetry() {
  if (!cloud || cloud.retry) return;
  const wait = DELAYS[Math.min(cloud.tries, DELAYS.length - 1)];
  cloud.tries++;
  cloud.retry = setTimeout(() => {
    cloud.retry = null;
    // Sin conexión no se intenta: se espera al aviso de que ha vuelto (evento online) o al siguiente turno.
    if (!online()) return scheduleRetry();
    pushAll();
  }, wait);
}

function schedule(key) {
  clearTimeout(cloud.timers.get(key));
  cloud.timers.set(key, setTimeout(() => {
    cloud.timers.delete(key);
    if (!online()) return scheduleRetry();
    push(key);
  }, 500));
}

// Sube enseguida lo que esté pendiente (por ejemplo, al cerrar la pestaña o la sesión).
// Devuelve true si todo se ha guardado bien en la nube.
export function flush() {
  if (!cloud) return Promise.resolve(true);
  if (!cloud.dirty.size) return Promise.resolve(true);
  return pushAll();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  // Vuelve la conexión: se sube todo lo pendiente.
  window.addEventListener('online', () => {
    if (!cloud) return;
    cloud.tries = 0;
    emit();
    if (cloud.dirty.size) pushAll();
    else {
      cloud.offline = false;
      cloud.failing = false;
      emit();
    }
  });
  window.addEventListener('offline', () => {
    if (!cloud) return;
    cloud.offline = true;
    emit();
  });
}

export const isCloud = () => !!cloud;

// Al cerrar sesión: si todo está subido, se borra la copia del dispositivo (por si lo usa otra persona).
// Si queda algo pendiente se conserva, y se subirá la próxima vez que esta cuenta entre aquí.
export async function leaveDevice() {
  if (!cloud) return true;
  const ok = await flush();
  if (ok && !cloud.dirty.size) await local.clearUser(cloud.userId).catch(() => {});
  return ok;
}

export const storage = {
  getItem(key) {
    if (cloud) return cloud.cache.has(key) ? cloud.cache.get(key) : null;
    return ls ? ls.getItem(key) : (memory.has(key) ? memory.get(key) : null);
  },
  setItem(key, value) {
    if (cloud) {
      cloud.cache.set(key, value);
      cloud.dirty.add(key);
      local.put(cloud.userId, key, { v: value, dirty: true });
      schedule(key);
      emit();
      return;
    }
    if (ls) ls.setItem(key, value); // puede lanzar si se llena el espacio: quien llama lo controla
    else memory.set(key, value);
  },
  removeItem(key) {
    if (cloud) {
      cloud.cache.delete(key);
      cloud.dirty.add(key);
      local.put(cloud.userId, key, { del: true, dirty: true });
      schedule(key);
      emit();
      return;
    }
    if (ls) ls.removeItem(key);
    else memory.delete(key);
  },
};
