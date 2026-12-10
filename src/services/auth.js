// Autenticación con Supabase: registro, acceso, contraseña olvidada, cierre de sesión y baja.
// Reglas de negocio:
//  - El correo de registro no se puede cambiar (la base de datos lo impide, ver supabase/esquema.sql).
//  - Una sola prueba gratis de 7 días por correo, aunque la cuenta se elimine y se vuelva a crear
//    (tabla trial_emails, que guarda solo la huella del correo y no se borra con la cuenta).
import { supabase, setRemember } from './supabase.js';

const site = () => location.origin + '/';

// Traduce los mensajes de Supabase a textos claros en español.
export function authError(e) {
  const m = String(e?.message || e || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'El correo o la contraseña no son correctos.';
  if (m.includes('email not confirmed')) return 'Todavía no has confirmado tu correo. Abre el enlace que te hemos enviado.';
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('ya existe')) return 'Ya existe una cuenta con este correo. Entra con tu contraseña.';
  if (m.includes('password') && (m.includes('least') || m.includes('weak') || m.includes('short'))) return 'La contraseña es demasiado corta o sencilla. Usa al menos 8 caracteres.';
  if (m.includes('same') && m.includes('password')) return 'La contraseña nueva tiene que ser distinta de la anterior.';
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many')) return 'Has hecho demasiados intentos seguidos. Espera un momento y vuelve a probar.';
  if (m.includes('invalid') && m.includes('email')) return 'Revisa el correo: parece que no está bien escrito.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No hay conexión. Comprueba tu internet y vuelve a intentarlo.';
  return 'No se ha podido completar. Inténtalo de nuevo en unos minutos.';
}

export async function getSession() {
  // Sin conexión no se puede renovar el acceso caducado (Supabase lo reintentaría durante un buen rato):
  // se entra con la sesión guardada en este dispositivo y Supabase la renueva sola al volver internet.
  if (navigator.onLine === false && storedSession()) return storedSession();
  const slow = new Promise(ok => setTimeout(() => ok({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }), 12000));
  const { data, error } = await Promise.race([supabase.auth.getSession(), slow]);
  if (data.session || !error) return data.session;
  // Conexión que falla: Supabase deja la sesión guardada y la renueva al volver; mientras, se entra con ella.
  if (error.name === 'AuthRetryableFetchError' || navigator.onLine === false) return storedSession();
  return null;
}

function storedSession() {
  try {
    const k = supabase.auth.storageKey;
    const raw = localStorage.getItem(k) || sessionStorage.getItem(k);
    const s = raw ? JSON.parse(raw) : null;
    return s && s.user && s.refresh_token ? s : null;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const s = await getSession();
  return s ? s.user : null;
}

export function onAuthChange(cb) {
  return supabase.auth.onAuthStateChange((event, session) => cb(event, session));
}

// Devuelve 'confirmar' si hay que abrir el enlace del correo, o la sesión si entra directamente.
export async function signUp({ nombre, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nombre }, emailRedirectTo: site() },
  });
  if (error) throw error;
  // Si el correo ya tenía cuenta, Supabase no da error pero devuelve el usuario sin identidades.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('ya existe');
  return data.session || 'confirmar';
}

export async function resendConfirmation(email) {
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: site() } });
  if (error) throw error;
}

export async function signIn(email, password, remember = true) {
  setRemember(remember);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function sendPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: site() });
  if (error) throw error;
}

export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  // Sin conexión no se puede avisar al servidor: al menos se cierra la sesión en este dispositivo.
  if (error) await supabase.auth.signOut({ scope: 'local' });
}

// Perfil (nombre y empresa). El correo sale siempre de la cuenta y no se edita.
export async function loadProfile(userId) {
  const { data } = await supabase.from('profiles').select('nombre, empresa').eq('id', userId).maybeSingle();
  return data || null;
}

export async function saveProfile(userId, { nombre, empresa }) {
  await supabase.from('profiles').update({ nombre, empresa }).eq('id', userId);
}

// Prueba gratis: devuelve { plan, date } si este correo ya la usó, o null.
export async function trialUsed() {
  const { data, error } = await supabase.rpc('prueba_usada');
  if (error) return null;
  return data || null;
}

// Intenta empezar la prueba. Devuelve { ok, plan, date }.
export async function startTrial(plan) {
  const { data, error } = await supabase.rpc('usar_prueba', { p_plan: plan });
  if (error) throw error;
  return data;
}

// Elimina la cuenta y todos sus datos (lo hace el servidor: api/eliminar-cuenta.js).
export async function deleteAccount() {
  const s = await getSession();
  if (!s) throw new Error('Sin sesión');
  const r = await fetch('/api/eliminar-cuenta', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token } });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || 'No se ha podido eliminar la cuenta.');
  }
  await supabase.auth.signOut().catch(() => {});
}
