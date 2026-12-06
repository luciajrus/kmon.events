// POST /api/eliminar-cuenta
// Elimina la cuenta del usuario que llama y todos sus datos (perfil y datos de la app se borran en cascada).
// Antes guarda la huella del correo en trial_emails, como avisa la app: al volver a registrarse con el mismo
// correo no habrá otra prueba gratis.
// Necesita en Vercel: VITE_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (clave secreta, solo en el servidor).
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !secret) return res.status(503).json({ error: 'La eliminación de cuentas todavía no está configurada en el servidor.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sin sesión' });

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: 'Sesión no válida. Vuelve a entrar.' });
  const user = data.user;

  if (user.email) {
    const email_hash = createHash('sha256').update(user.email.trim().toLowerCase(), 'utf8').digest('hex');
    const { error: e1 } = await admin.from('trial_emails').upsert({ email_hash, plan: 'cuenta-eliminada' }, { onConflict: 'email_hash', ignoreDuplicates: true });
    if (e1) return res.status(500).json({ error: 'No se ha podido eliminar la cuenta. Inténtalo más tarde.' });
  }
  const { error: e2 } = await admin.auth.admin.deleteUser(user.id);
  if (e2) return res.status(500).json({ error: 'No se ha podido eliminar la cuenta. Inténtalo más tarde.' });
  return res.status(200).json({ ok: true });
}
