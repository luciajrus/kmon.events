// Service worker de K·mon events: guarda la web en el dispositivo para que se abra sin conexión.
// Plantilla: al compilar (vite.config.js) se rellenan VERSION y la lista de archivos de la web, y se
// publica como /sw.js. Los datos de cada cuenta no pasan por aquí (ver services/storage.js).
//  - La página: primero internet (para tener siempre la última versión); sin conexión, la copia guardada.
//  - Archivos de la web (/assets, iconos): la copia guardada; si falta, se descarga y se guarda.
//  - Tipografías de Google: la copia guardada, y se actualiza por detrás.
//  - Nunca se guardan: /api, las invitaciones /i/... ni la base de datos (Supabase).
const VERSION = '__VERSION__';
const FILES = __FILES__;
const WEB = 'kmon-web-' + VERSION;
const FONTS = 'kmon-fuentes';
const PAGE = '/index.html';
const FONT_CSS = '__FONT_CSS__';
// Algunos servidores responden con "Vary", y entonces la copia no se encontraría: se ignora.
const ANY = { ignoreVary: true };

// Tipografías: se guardan desde la primera visita (la hoja de estilos de Google y sus archivos).
async function saveFonts() {
  if (!FONT_CSS) return;
  try {
    const c = await caches.open(FONTS);
    const res = await fetch(FONT_CSS, { mode: 'cors' });
    if (!res.ok) return;
    const css = await res.clone().text();
    await c.put(FONT_CSS, res);
    const urls = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"\s]+/g) || [])];
    await Promise.all(urls.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  } catch {}
}

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(WEB).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
  saveFonts();
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('kmon-web-') && k !== WEB).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), ms))]);

async function page(req) {
  const c = await caches.open(WEB);
  try {
    const res = await timeout(fetch(req), 6000);
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) c.put(PAGE, res.clone());
    return res;
  } catch {
    return (await c.match(PAGE, ANY)) || (await caches.match(PAGE, ANY)) || Response.error();
  }
}

async function cached(req, name) {
  const hit = await caches.match(req, ANY);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(name)).put(req, res.clone());
  return res;
}

async function fonts(req) {
  const c = await caches.open(FONTS);
  const hit = await c.match(req, ANY);
  const net = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') c.put(req, res.clone());
    return res;
  }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/i/') || url.pathname === '/sw.js') return;
    if (req.mode === 'navigate') return ev.respondWith(page(req));
    return ev.respondWith(cached(req, WEB));
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return ev.respondWith(fonts(req));
});
