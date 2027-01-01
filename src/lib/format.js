// Utilidades de formato: fechas, moneda, escape de HTML, slugs e iniciales.

import { TODAY } from '../config/constants.js';

export const d = s => new Date(s);

export const days = (a, b) => Math.round((a - b) / 864e5);

export const NF = (() => {
  try {
    return new Intl.NumberFormat('es-ES', {
      useGrouping: 'always',
      maximumFractionDigits: 0
    });
  } catch (x) {
    return new Intl.NumberFormat('es-ES');
  }
})();

export const fmt = n => NF.format(n) + ' €';

export const fdate = s => d(s).toLocaleDateString('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
});

export const esc = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);

export const ini = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export const price = v => v ? NF.format(Math.floor(v)) + ',' + String(Math.round(v % 1 * 100)).padStart(2, '0') + ' €' : 'Gratis';

export const lim = v => v === Infinity ? 'ilimitados' : v;

export const iso = x => x.toISOString().slice(0, 10);

export const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

export const slugify = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'evento';


// Fecha corta sin año: "3 dic".
export const corto = s => d(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

// Tiempo que queda hasta una fecha, en palabras.
export function quedan(s) {
  const n = days(d(s), TODAY);
  return n > 1 ? `Faltan ${n} días` : n === 1 ? 'Es mañana' : n === 0 ? 'Es hoy' : n === -1 ? 'Fue ayer' : `Fue hace ${-n} días`;
}
