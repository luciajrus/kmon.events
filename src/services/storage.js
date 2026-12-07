// Adaptador de almacenamiento.
// Sin cuenta (modo demostración) guarda los datos en el navegador (localStorage), igual que el prototipo.
// Con cuenta (Supabase) guarda cada clave en la tabla app_data de ese usuario: al entrar se cargan todas
// en memoria y cada cambio se sube a la base de datos unos instantes después.
// La interfaz es siempre la misma: getItem(clave), setItem(clave, valor), removeItem(clave).
// Ver docs/ARQUITECTURA.md.
import { supabase } from './supabase.js';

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
let cloud = null; // { userId, cache: Map, timers: Map }
const listeners = new Set();
export const onSyncError = fn => listeners.add(fn);

export async function useCloud(userId) {
  const { data, error } = await supabase.from('app_data').select('key, value').eq('user_id', userId);
  if (error) throw error;
  cloud = { userId, cache: new Map((data || []).map(r => [r.key, r.value])), timers: new Map() };
}

async function push(key) {
  const value = cloud.cache.get(key);
  const { error } = await supabase.from('app_data').upsert({ user_id: cloud.userId, key, value, updated_at: new Date().toISOString() });
  if (error) listeners.forEach(fn => fn(error));
  return !error;
}

function schedule(key) {
  clearTimeout(cloud.timers.get(key));
  cloud.timers.set(key, setTimeout(() => {
    cloud.timers.delete(key);
    push(key);
  }, 500));
}

// Sube enseguida lo que esté pendiente (por ejemplo, al cerrar la pestaña o la sesión).
// Devuelve true si todo se ha guardado bien.
export function flush() {
  if (!cloud) return Promise.resolve(true);
  const keys = [...cloud.timers.keys()];
  keys.forEach(k => clearTimeout(cloud.timers.get(k)));
  cloud.timers.clear();
  return Promise.all(keys.map(push)).then(r => r.every(Boolean));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}

export const isCloud = () => !!cloud;

export const storage = {
  getItem(key) {
    if (cloud) return cloud.cache.has(key) ? cloud.cache.get(key) : null;
    return ls ? ls.getItem(key) : (memory.has(key) ? memory.get(key) : null);
  },
  setItem(key, value) {
    if (cloud) {
      cloud.cache.set(key, value);
      schedule(key);
      return;
    }
    if (ls) ls.setItem(key, value); // puede lanzar si se llena el espacio: quien llama lo controla
    else memory.set(key, value);
  },
  removeItem(key) {
    if (cloud) {
      cloud.cache.delete(key);
      supabase.from('app_data').delete().eq('user_id', cloud.userId).eq('key', key);
      return;
    }
    if (ls) ls.removeItem(key);
    else memory.delete(key);
  },
};
