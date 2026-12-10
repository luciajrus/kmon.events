// Registra el service worker (public/sw.js se genera al compilar, ver vite.config.js) para que la web
// se abra también sin conexión. Solo en la versión publicada: en "npm run dev" no se usa.
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const go = () => navigator.serviceWorker.register('/sw.js').catch(e => console.warn('sin conexión', e && e.message));
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
}
