// Invitación pública, sin cuenta: GET /api/invitacion?t=<código> y POST /api/invitacion
// El invitado abre /i/<código>/... y esta función le enseña solo lo que va en la tarjeta de invitación
// (título, fecha, lugar, hora, mensaje y foto). Nunca devuelve la lista de invitados, tareas, presupuesto
// ni ningún otro dato de la cuenta. Con POST guarda su respuesta en respuestas_invitacion; la app del
// organizador la pasa sola a su lista de invitados (src/services/invitaciones.js).
// Además, /i/<código>/... llega aquí (vercel.json) con ?pagina=1: se devuelve la app con las etiquetas
// de vista previa (título, texto y foto) que WhatsApp y otras apps enseñan al pegar el enlace; y con ?foto=1
// se sirve la foto de portada como imagen.
// Necesita en Vercel: VITE_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (clave secreta, solo en el servidor).
import { createClient } from '@supabase/supabase-js';
import { CAMPOS, confirma, diaMes, falta, limiteInv, lugarInv, pide, plazoCerrado, soloPedido } from '../src/lib/invitacion.js';

const TOKEN = /^[a-z0-9]{20}$/;
const MAX_PENDIENTES = 500; // respuestas sin pasar a la lista por enlace, para que nadie llene la base de datos

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

function admin() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Busca el evento del enlace en los datos de su organizador.
async function findEvent(db, token) {
  const { data: inv, error } = await db.from('invitaciones').select('user_id').eq('token', token).maybeSingle();
  if (error) throw error;
  if (!inv) return null;
  const { data: row, error: e2 } = await db.from('app_data').select('value').eq('user_id', inv.user_id).eq('key', 'ev-proto3').maybeSingle();
  if (e2) throw e2;
  let events = [];
  try {
    events = JSON.parse(row?.value || '[]');
  } catch {}
  let ev = Array.isArray(events) ? events.find(e => e && e.invTok === token) : null;
  // Si el evento está compartido con el equipo, la copia más reciente está en eventos_compartidos.
  if (ev && ev.shareId) {
    const { data: sh } = await db.from('eventos_compartidos').select('datos').eq('id', ev.shareId).maybeSingle();
    try {
      if (sh && sh.datos) ev = Object.assign({}, ev, JSON.parse(sh.datos));
    } catch {}
  }
  return ev ? { userId: inv.user_id, ev } : null;
}

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()); // AAAA-MM-DD

function publicView(e) {
  const img = typeof e.invImg === 'string' && /^(data:image\/|https:\/\/)/.test(e.invImg) && e.invImg.length < 1500000 ? e.invImg : '';
  return {
    name: str(e.name, 200),
    invTitle: str(e.invTitle, 200),
    date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? e.date : '',
    place: str(lugarInv(e), 300), // oculto: ni siquiera sale del servidor
    invLim: limiteInv(e),
    cerrada: plazoCerrado(e, hoy()),
    invPide: Object.fromEntries(CAMPOS.map(([k]) => [k, pide(e, k)])),
    start: Array.isArray(e.sched) && Array.isArray(e.sched[0]) ? str(e.sched[0][0], 20) : '',
    invMsg: str(e.invMsg, 2000),
    invImg: img,
    invFmt: img && (e.invFmt === 'peque' || e.invFmt === 'grande') ? e.invFmt : ''
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método no permitido' });
  }
  const db = admin();
  if (!db && req.method === 'GET' && req.query?.pagina) return sendPage(req, res, null, '');
  if (!db) return res.status(503).json({ error: 'Las invitaciones todavía no están activadas en el servidor.' });

  const body = req.method === 'POST' ? (typeof req.body === 'string' ? safeJson(req.body) : req.body) || {} : {};
  const token = String(req.method === 'GET' ? req.query?.t || '' : body.t || '');
  if (!TOKEN.test(token)) {
    if (req.method === 'GET' && req.query?.pagina) return sendPage(req, res, null, '');
    return res.status(404).json({ error: 'Esta invitación no existe.' });
  }

  try {
    const found = await findEvent(db, token);
    if (req.method === 'GET' && req.query?.foto) return sendPhoto(res, found ? publicView(found.ev).invImg : '');
    if (req.method === 'GET' && req.query?.pagina) return sendPage(req, res, found ? publicView(found.ev) : null, token);
    if (!found) return res.status(404).json({ error: 'Esta invitación ya no existe.' });
    if (req.method === 'GET') return res.status(200).json({ ok: true, inv: publicView(found.ev) });

    const rsvp = body.rsvp === 'Sí' || body.rsvp === 'No' ? body.rsvp : null;
    if (plazoCerrado(found.ev, hoy())) return res.status(403).json({ error: `El plazo para responder terminó el ${diaMes(limiteInv(found.ev))}. Habla con quien te invitó.` });
    const datos = soloPedido(found.ev, {
      rsvp,
      n: str(body.n, 80),
      a: str(body.a, 120),
      tel: str(body.tel, 40),
      mail: str(body.mail, 160),
      plus: rsvp === 'Sí' ? Math.max(0, Math.min(10, parseInt(body.plus, 10) || 0)) : 0,
      menu: rsvp === 'Sí' ? str(body.menu, 300) : '',
      note: str(body.note, 1000),
      ts: new Date().toISOString()
    });
    if (!rsvp || !datos.n || !datos.a) return res.status(400).json({ error: 'Faltan datos: indica si asistirás, tu nombre y tus apellidos.' });
    if (datos.mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.mail)) return res.status(400).json({ error: 'El email no parece correcto.' });

    const f = falta(found.ev, datos);
    if (f) return res.status(400).json({ error: `Falta un dato: ${f}.` });

    const { count, error: e1 } = await db.from('respuestas_invitacion').select('id', { count: 'exact', head: true }).eq('token', token);
    if (e1) throw e1;
    if ((count || 0) >= MAX_PENDIENTES) return res.status(429).json({ error: 'Ahora mismo no se pueden recibir más respuestas. Inténtalo más tarde.' });

    const { error: e2 } = await db.from('respuestas_invitacion').insert({ token, user_id: found.userId, datos });
    if (e2) throw e2;
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('invitacion', err && err.code, err && err.message);
    if (req.method === 'GET' && req.query?.pagina) return sendPage(req, res, null, '');
    return res.status(500).json({ error: 'No se ha podido completar. Inténtalo de nuevo en un momento.', code: String((err && err.code) || '') });
  }
}

const escHtml = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function origin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return host ? proto + '://' + host : '';
}

// La página de la app (index.html con sus archivos), leída una vez por despliegue.
let shellHtml = null;
async function appShell(req) {
  if (shellHtml) return shellHtml;
  const r = await fetch(origin(req) + '/index.html', { headers: { Accept: 'text/html' } });
  if (!r.ok) throw new Error('index.html ' + r.status);
  shellHtml = await r.text();
  return shellHtml;
}

function longDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

async function sendPage(req, res, v, token) {
  let html;
  try {
    html = await appShell(req);
  } catch (err) {
    console.error('invitacion pagina', err && err.message);
    return res.status(502).send('No se ha podido abrir la invitación. Inténtalo de nuevo en un momento.');
  }
  if (v) {
    const base = origin(req);
    const title = v.invTitle || v.name || 'Invitación';
    const when = longDate(v.date);
    const desc = (when ? when.charAt(0).toUpperCase() + when.slice(1) : '') + (v.place ? ' · ' + v.place : '') + ' · ' + confirma(v);
    const img = v.invImg ? base + '/api/invitacion?foto=1&t=' + token : base + '/kmon-k-512.png';
    const url = base + '/i/' + token;
    const tags = [
      '<meta name="robots" content="noindex">',
      `<meta name="description" content="${escHtml(desc)}">`,
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="K·mon events">',
      `<meta property="og:title" content="${escHtml(title)}">`,
      `<meta property="og:description" content="${escHtml(desc)}">`,
      `<meta property="og:image" content="${escHtml(img)}">`,
      v.invImg ? (v.invFmt ? `<meta property="og:image:width" content="${v.invFmt === 'peque' ? 600 : 1200}"><meta property="og:image:height" content="${v.invFmt === 'peque' ? 600 : 630}">` : '') : '<meta property="og:image:width" content="512"><meta property="og:image:height" content="512">',
      `<meta property="og:url" content="${escHtml(url)}">`,
      `<meta name="twitter:card" content="${v.invImg && v.invFmt !== 'peque' ? 'summary_large_image' : 'summary'}">`
    ].join('');
    html = html.replace(/<meta name="description"[^>]*>/, '').replace(/<title>[^<]*<\/title>/, `<title>${escHtml(title)} · K·mon events</title>`).replace('</head>', tags + '</head>');
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
  return res.status(200).send(html);
}

function sendPhoto(res, img) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(img || '');
  if (!m) {
    res.setHeader('Location', '/kmon-k-512.png');
    return res.status(302).end();
  }
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
  return res.status(200).send(Buffer.from(m[2], 'base64'));
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
