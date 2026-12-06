// Conexión con Supabase (login y base de datos).
// Solo se activa si están las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
// (en Vercel: Project Settings > Environment Variables). Sin ellas la app funciona
// como demostración, con los datos guardados en el navegador.
import { createClient } from '@supabase/supabase-js';

// Se acepta también la dirección copiada con /rest/v1/ al final (así aparece en Supabase > Data API).
const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

// Hay que mirarlo antes de crear el cliente, porque el cliente limpia la dirección al leer el enlace.
export const fromRecoveryLink = /type=recovery/.test(location.hash) || /type=recovery/.test(location.search);

// "Mantener la sesión iniciada": si está desmarcado, la sesión se guarda solo mientras el navegador esté abierto.
const REMEMBER = 'kmon-recordar';
const pick = () => {
  try {
    return localStorage.getItem(REMEMBER) === '0' ? sessionStorage : localStorage;
  } catch {
    return null;
  }
};
export function setRemember(on) {
  try {
    localStorage.setItem(REMEMBER, on ? '1' : '0');
  } catch {}
}
const sessionStore = {
  getItem: k => pick()?.getItem(k) ?? null,
  setItem: (k, v) => pick()?.setItem(k, v),
  removeItem: k => {
    try {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    } catch {}
  },
};

export const supabase = url && key ? createClient(url, key, {
  auth: { storage: sessionStore, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;

export const authEnabled = !!supabase;
