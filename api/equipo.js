// Invitaciones al equipo de trabajo (Zona de trabajo > Equipo).
//
// Organizador (con sesión):
//   POST { accion: 'invitar', colab: { id, n, rol, mail } } → crea (o renueva) la invitación de ese colaborador,
//        le envía el correo si hay servicio de correo configurado y devuelve { link, enviado }.
//   POST { accion: 'quitar', colab: id } → borra la invitación (la persona deja de ver el equipo).
// Persona invitada:
//   GET  ?t=<código> → datos de la tarjeta de invitación (quién invita, nombre, correo y rol). Sin sesión.
//   POST { accion: 'crear-cuenta', t, nombre, password } → crea su cuenta con el correo de la invitación, ya
//        confirmada (el enlace le llegó a ese correo), para que pueda entrar al momento.
//   POST { accion: 'aceptar', t } (con sesión) → la une al equipo.
//   GET  ?accion=mis-equipos (con sesión) → equipos a los que pertenece, con las tareas que le han asignado.
//
// Necesita en Vercel: VITE_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Para enviar los correos: RESEND_API_KEY y
// EMAIL_FROM (por ejemplo "K·mon events <equipo@tudominio.com>"). Sin ellas, la app ofrece copiar el enlace y
// enviarlo por WhatsApp o desde el correo de quien invita.
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const TOKEN = /^[a-z0-9]{32}$/;
const MAX_DIA = 40; // invitaciones por organizador cada 24 horas, para que nadie use la app para enviar correo masivo
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const escHtml = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function admin() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

function newToken() {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(randomBytes(32), x => abc[x % 36]).join('');
}

function origin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return (process.env.APP_URL || '').trim().replace(/\/+$/, '') || (host ? proto + '://' + host : '');
}

async function userOf(db, req) {
  const jwt = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const { data, error } = await db.auth.getUser(jwt);
  return error || !data?.user ? null : data.user;
}

async function ownerName(db, ownerId) {
  const { data } = await db.from('profiles').select('nombre, empresa, email').eq('id', ownerId).maybeSingle();
  const n = str(data?.nombre, 80);
  return { n: n || str(data?.email, 160).split('@')[0] || 'Tu organizador', empresa: str(data?.empresa, 120), email: str(data?.email, 160) };
}

async function readKey(db, userId, key) {
  const { data, error } = await db.from('app_data').select('value').eq('user_id', userId).eq('key', key).maybeSingle();
  if (error) throw error;
  try {
    return JSON.parse(data?.value || 'null');
  } catch {
    return null;
  }
}

async function sharedRows(db, ownerId) {
  const m = new Map();
  const { data, error } = await db.from('eventos_compartidos').select('id, datos').eq('owner_id', ownerId);
  if (error) return m; // tabla aún sin crear: se usan los datos de la cuenta
  (data || []).forEach(r => {
    try {
      m.set(r.id, JSON.parse(r.datos));
    } catch {}
  });
  return m;
}

// ---------- Correo ----------
function mailHtml({ quien, empresa, nombre, rol, link }) {
  const de = escHtml(quien) + (empresa ? ' (' + escHtml(empresa) + ')' : '');
  return `<!doctype html><html lang="es"><body style="margin:0;background:#F2EBDD;font-family:Inter,Arial,sans-serif;color:#49352D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2EBDD;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FBF8F2;border:1px solid #E4D9C6;border-radius:4px">
<tr><td style="background:#49352D;padding:22px 28px;border-radius:4px 4px 0 0;font-family:Georgia,serif;font-size:24px;color:#F2EBDD">K·mon <span style="font-style:italic;color:#D98A99">events</span></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 6px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#796052">Invitación al equipo de trabajo</p>
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:600;font-size:26px;line-height:1.25;color:#49352D">Hola${nombre ? ' ' + escHtml(nombre.split(' ')[0]) : ''}, ${de} te ha invitado a su equipo</h1>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Con K·mon events organizáis los eventos juntos: verás las tareas que te asignen, sus fechas y en qué evento son.${rol ? ` Tu papel en el equipo: <b>${escHtml(rol)}</b>.` : ''}</p>
<p style="margin:24px 0"><a href="${escHtml(link)}" style="display:inline-block;background:#7A2433;color:#fff;text-decoration:none;padding:13px 26px;border-radius:4px;font-size:15px;font-weight:600">Unirme al equipo</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#796052;line-height:1.5">Si no tienes cuenta, la crearás en un minuto con este mismo correo. Si el botón no funciona, copia este enlace en el navegador:</p>
<p style="margin:0;font-size:13px;word-break:break-all"><a href="${escHtml(link)}" style="color:#796052">${escHtml(link)}</a></p>
</td></tr></table>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#796052;line-height:1.5">Recibes este correo porque ${escHtml(quien)} ha añadido tu dirección a su equipo en K·mon events. Si no conoces a esta persona, puedes ignorarlo.</p>
</td></tr></table></body></html>`;
}

function mailText({ quien, empresa, nombre, rol, link }) {
  return `Hola${nombre ? ' ' + nombre.split(' ')[0] : ''}:\n\n${quien}${empresa ? ' (' + empresa + ')' : ''} te ha invitado a su equipo de trabajo en K·mon events.${rol ? '\nTu papel en el equipo: ' + rol + '.' : ''}\n\nPara unirte, abre este enlace:\n${link}\n\nSi no tienes cuenta, la crearás en un minuto con este mismo correo.`;
}

async function sendMail({ to, replyTo, subject, html, text }) {
  const key = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || '').trim();
  if (!key || !from) return { enviado: false, motivo: 'sin-servicio' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) })
  });
  if (r.ok) return { enviado: true };
  const j = await r.json().catch(() => ({}));
  console.error('equipo correo', r.status, j && (j.name || j.message));
  return { enviado: false, motivo: 'error-envio' };
}

// ---------- Acciones ----------
async function invitar(db, req, res, user, body) {
  const c = body.colab || {};
  const colab = { id: str(c.id, 40), n: str(c.n, 80), rol: str(c.rol, 80), mail: str(c.mail, 160).toLowerCase() };
  if (!/^[a-z0-9]{1,40}$/i.test(colab.id) || !colab.n) return res.status(400).json({ error: 'Faltan datos del colaborador.' });
  if (!MAIL.test(colab.mail)) return res.status(400).json({ error: 'Escribe un email correcto para enviar la invitación.' });
  if (colab.mail === String(user.email || '').toLowerCase()) return res.status(400).json({ error: 'Ese es tu propio correo: invita a otra persona.' });

  const desde = new Date(Date.now() - 864e5).toISOString();
  const { count, error: e0 } = await db.from('equipo_invitaciones').select('token', { count: 'exact', head: true }).eq('owner_id', user.id).gte('created_at', desde);
  if (e0) throw e0;
  if ((count || 0) >= MAX_DIA) return res.status(429).json({ error: 'Has enviado muchas invitaciones hoy. Prueba de nuevo mañana.' });

  const { data: prev, error: e1 } = await db.from('equipo_invitaciones').select('token, estado, email').eq('owner_id', user.id).eq('colab_id', colab.id).maybeSingle();
  if (e1) throw e1;
  if (prev && prev.estado === 'unido' && prev.email === colab.mail) return res.status(200).json({ ok: true, estado: 'unido' });

  // Siempre un código nuevo: si se corrige el correo, el enlace anterior deja de valer.
  const token = newToken();
  if (prev) {
    const { error } = await db.from('equipo_invitaciones').delete().eq('token', prev.token);
    if (error) throw error;
  }
  const { error: e2 } = await db.from('equipo_invitaciones').insert({ token, owner_id: user.id, colab_id: colab.id, nombre: colab.n, email: colab.mail, rol: colab.rol });
  if (e2) throw e2;

  const link = origin(req) + '/equipo/' + token;
  const o = await ownerName(db, user.id);
  const datos = { quien: o.n, empresa: o.empresa, nombre: colab.n, rol: colab.rol, link };
  const r = await sendMail({ to: colab.mail, replyTo: user.email, subject: `${o.n} te invita a su equipo en K·mon events`, html: mailHtml(datos), text: mailText(datos) });
  if (r.enviado) await db.from('equipo_invitaciones').update({ enviado_at: new Date().toISOString() }).eq('token', token);
  return res.status(200).json({ ok: true, estado: 'pendiente', link, enviado: r.enviado, motivo: r.motivo || '', quien: o.n });
}

async function invitacion(db, token) {
  const { data, error } = await db.from('equipo_invitaciones').select('*').eq('token', token).maybeSingle();
  if (error) throw error;
  return data;
}

async function verInvitacion(db, res, token) {
  const inv = await invitacion(db, token);
  if (!inv) return res.status(404).json({ error: 'Esta invitación ya no existe. Pide a quien te invitó que te la envíe de nuevo.' });
  const o = await ownerName(db, inv.owner_id);
  // ¿Ya hay una cuenta con este correo? Así la pantalla abre directamente en "Entrar" o en "Crear cuenta".
  let cuenta = false;
  const { data: p } = await db.from('profiles').select('id').eq('email', inv.email).maybeSingle();
  if (p) cuenta = true;
  return res.status(200).json({ ok: true, inv: { quien: o.n, empresa: o.empresa, nombre: inv.nombre, email: inv.email, rol: inv.rol, estado: inv.estado, cuenta } });
}

async function crearCuenta(db, res, body) {
  const token = String(body.t || '');
  if (!TOKEN.test(token)) return res.status(404).json({ error: 'Esta invitación no existe.' });
  const inv = await invitacion(db, token);
  if (!inv || inv.estado !== 'pendiente') return res.status(404).json({ error: 'Esta invitación ya no está disponible. Entra con tu cuenta.' });
  const nombre = str(body.nombre, 80), password = String(body.password || '');
  if (!nombre) return res.status(400).json({ error: 'Escribe tu nombre.' });
  if (password.length < 8 || password.length > 72) return res.status(400).json({ error: 'La contraseña tiene que tener al menos 8 caracteres.' });
  const { error } = await db.auth.admin.createUser({ email: inv.email, password, email_confirm: true, user_metadata: { nombre } });
  if (error) {
    const m = String(error.message || '').toLowerCase();
    if (m.includes('already') || m.includes('exists') || error.status === 422) return res.status(409).json({ error: 'Ya existe una cuenta con este correo. Entra con tu contraseña.' });
    if (m.includes('password')) return res.status(400).json({ error: 'La contraseña es demasiado sencilla. Usa al menos 8 caracteres.' });
    throw error;
  }
  return res.status(200).json({ ok: true, email: inv.email });
}

async function aceptar(db, res, user, body) {
  const token = String(body.t || '');
  if (!TOKEN.test(token)) return res.status(404).json({ error: 'Esta invitación no existe.' });
  const inv = await invitacion(db, token);
  if (!inv) return res.status(404).json({ error: 'Esta invitación ya no existe. Pide a quien te invitó que te la envíe de nuevo.' });
  if (inv.owner_id === user.id) return res.status(400).json({ error: 'Es una invitación de tu propio equipo.' });
  if (inv.estado === 'unido') {
    if (inv.miembro_id === user.id) return res.status(200).json({ ok: true, quien: (await ownerName(db, inv.owner_id)).n });
    return res.status(409).json({ error: 'Esta invitación ya la ha usado otra cuenta.' });
  }
  const { error } = await db.from('equipo_invitaciones').update({ estado: 'unido', miembro_id: user.id, miembro_email: user.email, unido_at: new Date().toISOString() }).eq('token', token).eq('estado', 'pendiente');
  if (error) throw error;
  return res.status(200).json({ ok: true, quien: (await ownerName(db, inv.owner_id)).n });
}

async function quitar(db, res, user, body) {
  const id = str(body.colab, 40);
  if (!id) return res.status(400).json({ error: 'Falta el colaborador.' });
  const { error } = await db.from('equipo_invitaciones').delete().eq('owner_id', user.id).eq('colab_id', id);
  if (error) throw error;
  return res.status(200).json({ ok: true });
}

// Equipos de la persona: por cada uno, quién organiza, su papel y las tareas que tiene asignadas.
// Solo se devuelve lo suyo: nunca invitados, presupuesto, proveedores ni documentos.
async function misEquipos(db, res, user) {
  const { data, error } = await db.from('equipo_invitaciones').select('owner_id, colab_id, rol, unido_at').eq('miembro_id', user.id).eq('estado', 'unido').order('unido_at');
  if (error) throw error;
  const equipos = [];
  for (const r of data || []) {
    const [o, blob, team, shared] = await Promise.all([ownerName(db, r.owner_id), readKey(db, r.owner_id, 'ev-proto3'), readKey(db, r.owner_id, 'ev-team'), sharedRows(db, r.owner_id)]);
    // Los eventos compartidos se editan en eventos_compartidos: esa copia es la más reciente.
    const events = (Array.isArray(blob) ? blob : []).map(e => (e && e.shareId && shared.has(e.shareId) ? shared.get(e.shareId) : e));
    const me = Array.isArray(team?.team) ? team.team.find(c => c && c.id === r.colab_id) : null;
    const eventos = [];
    (Array.isArray(events) ? events : []).forEach(e => {
      if (!e || !Array.isArray(e.tasks)) return;
      const tareas = e.tasks.filter(t => Array.isArray(t) && t[4] === r.colab_id).map(t => ({
        t: str(t[0], 300),
        area: str(t[1], 60),
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(t[2] || '') ? t[2] : '',
        hecha: !!t[3],
        estado: t[3] ? (t[5] === 'No se hizo' ? 'No se hizo' : 'Hecha') : t[5] === 'En curso' ? 'En curso' : 'Pendiente'
      }));
      if (tareas.length) eventos.push({ name: str(e.name, 200), date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? e.date : '', place: str(e.place, 300), tareas });
    });
    equipos.push({ owner: r.owner_id, quien: o.n, empresa: o.empresa, rol: str(me?.rol ?? r.rol, 80), eventos });
  }
  return res.status(200).json({ ok: true, equipos });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método no permitido' });
  }
  const db = admin();
  if (!db) return res.status(503).json({ error: 'Las invitaciones al equipo todavía no están activadas en el servidor.' });
  const body = req.method === 'POST' ? (typeof req.body === 'string' ? safeJson(req.body) : req.body) || {} : {};
  try {
    if (req.method === 'GET' && req.query?.t) {
      const t = String(req.query.t);
      if (!TOKEN.test(t)) return res.status(404).json({ error: 'Esta invitación no existe.' });
      return await verInvitacion(db, res, t);
    }
    if (req.method === 'POST' && body.accion === 'crear-cuenta') return await crearCuenta(db, res, body);
    const user = await userOf(db, req);
    if (!user) return res.status(401).json({ error: 'Sesión no válida. Vuelve a entrar.' });
    if (req.method === 'GET' && req.query?.accion === 'mis-equipos') return await misEquipos(db, res, user);
    if (req.method === 'POST' && body.accion === 'invitar') return await invitar(db, req, res, user, body);
    if (req.method === 'POST' && body.accion === 'aceptar') return await aceptar(db, res, user, body);
    if (req.method === 'POST' && body.accion === 'quitar') return await quitar(db, res, user, body);
    return res.status(400).json({ error: 'Acción no válida.' });
  } catch (err) {
    console.error('equipo', err && err.code, err && err.message);
    // Falta ejecutar el apartado 8 de supabase/esquema.sql: la app sigue funcionando y lo explica con calma.
    if (['42P01', 'PGRST205', '42501'].includes(String(err && err.code)) || /equipo_invitaciones/.test(String(err && err.message))) {
      return res.status(503).json({ error: 'Las invitaciones al equipo se activarán en cuanto se termine de configurar la base de datos. Mientras tanto puedes añadir a la persona y asignarle tareas como hasta ahora.' });
    }
    return res.status(500).json({ error: 'No se ha podido completar. Inténtalo de nuevo en un momento.', code: String((err && err.code) || '') });
  }
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
