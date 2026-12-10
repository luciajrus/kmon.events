// Sesión de usuario: carga sus datos de Supabase al entrar y aplica su perfil al estado de la app.
import { loadProfile, saveProfile, trialUsed } from './auth.js';
import { flush, leaveDevice, readLocal, startedOffline, useCloud, writeLocal } from './storage.js';
import { S } from '../state/store.js';

export const ACCOUNT = { user: null };

export async function loadAccount(user) {
  ACCOUNT.user = user;
  const off = navigator.onLine === false;
  const [, profile, trial] = await Promise.all([useCloud(user.id), off ? null : loadProfile(user.id), off ? null : trialUsed()]);
  // Sin conexión, el nombre y la prueba gratis salen de lo guardado en el dispositivo la última vez.
  if (startedOffline()) {
    const c = readLocal('cuenta') || {};
    ACCOUNT.profile = profile || c.profile || null;
    ACCOUNT.trial = trial || c.trial || null;
  } else {
    ACCOUNT.profile = profile;
    ACCOUNT.trial = trial;
    writeLocal('cuenta', { profile, trial });
  }
}

// Se llama después de persistence.init(): el correo, el nombre y la prueba usada mandan sobre lo guardado.
export function applyAccount() {
  const u = ACCOUNT.user;
  if (!u) return;
  const p = ACCOUNT.profile || {};
  S.USER.mail = u.email;
  S.USER.n = p.nombre || S.USER.n || u.user_metadata?.nombre || '';
  S.USER.empresa = p.empresa ?? S.USER.empresa ?? '';
  S.USER.trialUsed = ACCOUNT.trial ? { plan: ACCOUNT.trial.plan, date: ACCOUNT.trial.date } : null;
  if (!S.USER.trialUsed) S.USER.trial = null;
}

export function saveAccountProfile() {
  if (ACCOUNT.user) saveProfile(ACCOUNT.user.id, { nombre: S.USER.n || '', empresa: S.USER.empresa || '' }).catch(() => {});
}

export const signedIn = () => !!ACCOUNT.user;
export { flush, leaveDevice };
