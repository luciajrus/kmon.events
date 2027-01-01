// GET /api/mantener-activa
// Visita automática a la base de datos. Supabase pausa los proyectos del plan gratis que pasan una semana
// casi sin actividad; Vercel llama aquí varias veces al día (apartado "crons" de vercel.json) para que la haya.
// Solo lee, y nunca devuelve datos: únicamente si la base de datos ha respondido.
// Necesita en Vercel: VITE_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (clave secreta, solo en el servidor).
// Opcional: CRON_SECRET; si existe, solo se atienden las visitas de Vercel, que la envía sola.
import { createClient } from '@supabase/supabase-js';

const LECTURAS = [['app_data', 'key'], ['invitaciones', 'token'], ['eventos_compartidos', 'id']];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido' });
  }
  const cron = (process.env.CRON_SECRET || '').trim();
  if (cron && req.headers.authorization !== 'Bearer ' + cron) return res.status(401).json({ error: 'No autorizado' });

  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !secret) return res.status(503).json({ ok: false, error: 'La base de datos no está configurada en el servidor.' });

  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const signal = AbortSignal.timeout(8000);
  const results = await Promise.all(LECTURAS.map(([tabla, col]) => db.from(tabla).select(col).limit(1).abortSignal(signal)));
  const fallos = results.filter(r => r.error);
  fallos.forEach(r => console.error('mantener-activa', r.status, r.error.code, r.error.message));
  // Si falla alguna lectura se responde con error, para que se vea en los registros de Vercel.
  return res.status(fallos.length ? 503 : 200).json({ ok: !fallos.length, lecturas: LECTURAS.length - fallos.length });
}
