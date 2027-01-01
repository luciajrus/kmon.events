// Línea de tiempo de Inicio: una fila por evento, desde hoy hasta su día, con una marca por cada tarea.
import { TODAY } from '../config/constants.js';
import { evTone, upcoming } from '../lib/domain.js';
import { corto, d, esc, quedan } from '../lib/format.js';

const MAXEV = 8, MINM = 4, MAXM = 12;
const mes = (D, n) => new Date(Date.UTC(D.getUTCFullYear(), D.getUTCMonth() + n, 1));

export function timeline() {
  const up = upcoming();
  if (!up.length) return '';
  const evs = up.slice(0, MAXEV),
    // A principios de mes se enseña también el anterior, para que "Hoy" no quede pegado al borde.
    ini = mes(TODAY, TODAY.getUTCDate() < 8 ? -1 : 0),
    last = d(evs[evs.length - 1].e.date),
    n = Math.max(MINM, Math.min(MAXM, (last.getUTCFullYear() - ini.getUTCFullYear()) * 12 + last.getUTCMonth() - ini.getUTCMonth() + 1)),
    fin = mes(ini, n),
    x = q => Math.round(Math.max(0, Math.min(100, (d(q) - ini) / (fin - ini) * 100)) * 100) / 100,
    ms = [...Array(n)].map((_, k) => mes(ini, k)),
    hoy = x(TODAY);
  const fila = ({ e, i }) => {
    const fx = x(e.date), fuera = d(e.date) >= fin;
    const marcas = e.tasks.filter(t => d(t[2]) >= ini && d(t[2]) < fin).map(t => `<em class="${t[3] ? 'ok' : d(t[2]) < TODAY ? 'late' : ''}" style="left:${x(t[2])}%" title="${esc(t[0])}, ${corto(t[2])}"></em>`).join('');
    return `<button class="gr" data-ev="${i}" style="--c:${evTone(e)}"><span class="gn"><b>${esc(e.name)}</b><small>${quedan(e.date)}</small></span><span class="gt">${ms.map(m => `<u style="left:${x(m)}%"></u>`).join('')}<s style="left:${hoy}%"></s><i style="left:${hoy}%;width:${Math.max(0, fx - hoy)}%"></i>${marcas}<strong class="${fx < 30 ? 'cerca' : ''}" style="left:${fx}%">${corto(e.date)}${fuera ? ' ›' : ''}</strong></span></button>`;
  };
  return `<section class="lt"><h2>Línea de tiempo</h2><div class="gantt"><div class="gh" aria-hidden="true"><span></span><div>${ms.map(m => {
    const t = m.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' });
    return `<span style="left:${x(m)}%">${n > 9 ? t.slice(0, 3) : t.slice(0, 3) + `<q>${t.slice(3)}</q>`}</span>`;
  }).join('')}</div></div>${evs.map(fila).join('')}</div>
 <p class="gley"><span><i class="h"></i>Hoy</span><span><i></i>Tarea pendiente</span><span><i class="l"></i>Tarea atrasada</span><span><i class="o"></i>Tarea hecha</span>${up.length > MAXEV ? `<button class="linkbtn" data-page="eventos">Ver los ${up.length} eventos</button>` : ''}</p></section>`;
}
