// Lógica de negocio: análisis de lo que falta, progreso, estados de tareas, planes, enlaces de invitación.
import { AREAS, COL, PAL, PLANS, TODAY, TPL, VST } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { d, days, fmt, slugify } from './format.js';
import { S } from '../state/store.js';
import { diaMes, limiteInv, lugarInv } from './invitacion.js';

// Color propio de cada evento (para distinguirlos en calendario, tarjetas y listas).
export const evCol = e => PAL[Math.max(0, EVENTS.indexOf(e)) % PAL.length];

export const hasB = e => e.hasBudget !== undefined ? e.hasBudget : e.budget > 0;

// Después del evento: las tareas de preparación que quedaron pendientes no vencen, quedan "sin cerrar"
// hasta que se marcan como hechas, como no hechas (hecha = 1 y estado NO_HECHA) o se pasan a otra fecha.
export const NO_HECHA = 'No se hizo';
export const noHecha = t => !!t[3] && t[5] === NO_HECHA;
export const pasado = e => d(e.date) < TODAY;
export const sinCerrar = (e, t) => !t[3] && pasado(e) && t[2] <= e.date;
export const vencida = (e, t) => !t[3] && d(t[2]) < TODAY && !sinCerrar(e, t);

// Marca o desmarca una tarea con su casilla.
export function marcar(t, on) {
  t[3] = on ? 1 : 0;
  if (t[5] === NO_HECHA) t[5] = 'Pendiente';
}

export const stOf = t => noHecha(t) ? NO_HECHA : t[3] ? 'Hecha' : t[5] === 'En curso' ? 'En curso' : 'Pendiente';

// Busca en mi equipo y, si no está, en el equipo de quien me comparte un evento (e._shared.team).
export const who = id => id ? S.TEAM.find(c => c.id === id) || EVENTS.reduce((f, e) => f || (e._shared && e._shared.team.find(c => c.id === id)), null) || undefined : undefined;

// Equipo con el que se asignan las tareas de un evento: el mío o el de quien me lo comparte.
export const teamFor = e => (e && e._shared ? e._shared.team : S.TEAM);

export const nameOf = id => who(id)?.n || 'Sin asignar';

export const idOf = (n, e) => teamFor(e).find(c => c.n === n)?.id || '';

export const PL = () => PLANS.find(x => x.k === S.USER.plan) || PLANS[2];

// El recorrido de bienvenida enseña todas las zonas, aunque el plan no las incluya.
export const rank = () => S.tour ? PLANS.length - 1 : PLANS.indexOf(PL());

export const activeEv = () => EVENTS.filter(e => !e._shared && d(e.date) >= TODAY).length;

export function storageUsed() {
  let n = 0;
  EVENTS.forEach(e => {
    (e.insp || []).forEach(f => n += (f.data || '').length * .75);
    (e.docs || []).forEach(f => n += f.size || (f.data || '').length * .75);
  });
  return n;
}

// Dinero de un proveedor que ya está comprometido: su importe si está contratado; si no, solo lo que se le haya pagado.
export const contratado = v => v[2] === 'Contratado';
export const gastoDe = v => contratado(v) ? +v[3] || 0 : +v[4] || 0;
const mismaCat = (a, b) => normName(a) === normName(b);

// Categorías que hacen falta y todavía no tienen un proveedor contratado.
export const sinCubrir = e => (e.need || (TPL[e.type] || { v: [] }).v).filter(c => !e.vendors.some(v => mismaCat(v[1], c) && contratado(v)));

// Lo que falta por contratar según los presupuestos: el más barato de cada categoría que aún no tiene a nadie contratado,
// para no sumar varias ofertas de lo mismo.
export function porContratar(e) {
  const min = {};
  let varios = false;
  e.vendors.forEach(v => {
    const k = normName(v[1]), n = Math.max(0, (+v[3] || 0) - (+v[4] || 0));
    if (contratado(v) || v[2] === 'Descartado' || !n || e.vendors.some(x => contratado(x) && mismaCat(x[1], v[1]))) return;
    if (k in min) varios = true;
    min[k] = k in min ? Math.min(min[k], n) : n;
  });
  return { n: Object.values(min).reduce((a, b) => a + b, 0), varios };
}

export function analyse(e) {
  const miss = [],
    score = {};
  AREAS.forEach(a => score[a] = [0, 0]);
  const fin = pasado(e), cerrar = [];
  e.tasks.forEach((T, k) => {
    const [t, a, due, done] = T;
    if (noHecha(T)) return;
    if (sinCerrar(e, T)) cerrar.push(k);
    score[a][1]++;
    if (done) score[a][0]++;else if (!sinCerrar(e, T)) {
      const left = days(d(due), TODAY);
      if (left < 0) miss.push({
        hi: 1,
        t,
        s: a + ' · vencida hace ' + -left + ' días'
      });else if (left <= 21) miss.push({
        hi: 0,
        t,
        s: a + ' · vence en ' + left + ' días'
      });
    }
  });
  const need = fin ? [] : e.need || (TPL[e.type] || {
    v: []
  }).v;
  need.forEach(c => {
    const vs = e.vendors.filter(x => mismaCat(x[1], c) && x[2] !== 'Descartado'),
      v = vs.find(contratado) || vs.sort((x, y) => VST.indexOf(y[2]) - VST.indexOf(x[2]))[0];
    score.Proveedores[1]++;
    if (v && contratado(v)) score.Proveedores[0]++;else miss.push({
      hi: 1,
      t: 'Falta proveedor de ' + c.toLowerCase(),
      s: v ? v[0] + ', ' + v[2].toLowerCase() : (e.need ? 'Hace falta para este evento' : 'Imprescindible para un evento de tipo ' + e.type.toLowerCase())
    });
  });
  const pend = fin ? 0 : e.gl.filter(p => p.rsvp === 'Pendiente').length;
  if (!fin) score.Invitados[1] += e.gl.length;
  if (!fin) score.Invitados[0] += e.gl.length - pend;
  if (pend) miss.push({
    hi: 0,
    t: pend + ' invitados sin confirmar asistencia',
    s: 'Invitados · envía recordatorio'
  });
  const spent = e.vendors.reduce((s, v) => s + gastoDe(v), 0),
    paid = e.vendors.reduce((s, v) => s + (+v[4] || 0), 0);
  // Ya celebrado: de lo que no son tareas, solo queda pagar a los proveedores.
  if (fin) e.vendors.forEach(v => {
    const due = gastoDe(v) - (+v[4] || 0);
    if (!contratado(v)) return;
    score.Presupuesto[1]++;
    if (due <= 0) score.Presupuesto[0]++;else miss.push({ hi: 1, t: `Falta por pagar ${fmt(due)} a ${v[0]}`, s: 'Presupuesto' });
  });
  if (!fin) score.Presupuesto[1]++;
  if (fin) ;else if (!(e.budget > 0) || spent <= e.budget) score.Presupuesto[0]++;else miss.push({
    hi: 1,
    t: 'Presupuesto superado en ' + fmt(spent - e.budget),
    s: 'Presupuesto · revisa partidas'
  });
  if (!fin) score.Logística[1]++;
  if (fin) ;else if (e.sched.length >= 3) score.Logística[0]++;else miss.push({
    hi: 0,
    t: 'Cronograma del día sin completar',
    s: 'Logística'
  });
  miss.sort((a, b) => b.hi - a.hi);
  return {
    miss,
    cerrar,
    score,
    spent,
    paid,
    left: days(d(e.date), TODAY)
  };
}

export const prog = e => {
  const s = analyse(e).score;
  let a = 0,
    b = 0;
  Object.values(s).forEach(([x, y]) => {
    a += x;
    b += y;
  });
  return b ? Math.round(a / b * 100) : 100;
};

export const upcoming = () => EVENTS.map((e, i) => ({
  e,
  i
})).filter(x => d(x.e.date) >= TODAY).sort((a, b) => d(a.e.date) - d(b.e.date));

export function items() {
  const out = [];
  EVENTS.forEach((e, i) => {
    out.push({
      date: e.date,
      kind: 'ev',
      t: e.name,
      i,
      c: evCol(e)
    });
    e.tasks.forEach((t, k) => out.push({
      date: t[2],
      kind: t[3] ? 'done' : sinCerrar(e, t) ? 'old' : vencida(e, t) ? 'late' : 'task',
      t: t[0],
      ev: e.name,
      i,
      k,
      c: evCol(e)
    }));
  });
  return out;
}

// Invitados previstos (e.guests, el número que se escribe al crear el evento) y personas que ya están en la lista, con sus acompañantes.
export const previstos = e => e.guests > 0 ? `${e.guests} ${+e.guests === 1 ? 'invitado previsto' : 'invitados previstos'}` : 'Invitados sin definir';
export const enLista = e => e.gl.reduce((n, g) => n + 1 + (g.rsvp !== 'No' ? +g.plus || 0 : 0), 0);

// Cena: el evento dice si la incluye (e.cena) y, si es así, todos los que asisten se quedan salvo que se marque lo contrario (g.cena === 0).
// Quien no se queda a cenar cuenta con sus acompañantes: o cenan todos o ninguno.
export const cenaDe = g => g.cena !== 0;

// Personas que se quedan a cenar: invitados (g), acompañantes (a) y total (t).
export function cenan(e) {
  const l = e.gl.filter(g => g.rsvp === 'Sí' && cenaDe(g)),
    a = l.reduce((n, g) => n + (+g.plus || 0), 0);
  return { g: l.length, a, t: l.length + a };
}

export const INV_BASE = location.origin + location.pathname;

export const slugOf = e => e.slug || slugify(invTitle(e));

export const invTitle = e => e.invTitle || e.name;

// Con cuenta, cada evento tiene un enlace público con su código secreto (/i/<código>/<final>), que se abre sin registrarse.
// En modo demostración el enlace solo funciona en este navegador.
export const invLink = (e, slug = slugOf(e)) => e.invTok ? location.origin + '/i/' + e.invTok + '/' + slug : INV_BASE + '#' + slug;

// Pasa una respuesta de la invitación a la lista de invitados: si ya está (por email o por nombre y apellidos) la actualiza.
// Coincidencias de invitados (para no repetir a nadie al importar o al responder por el enlace).
// Se compara sin tildes, mayúsculas ni espacios de más; el teléfono, solo por sus cifras (sin +34 ni 0034).
export const normName = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
export const normMail = t => String(t || '').trim().toLowerCase();
export function normTel(t) {
  let x = String(t || '').replace(/\D/g, '');
  if (x.startsWith('00')) x = x.slice(2);
  if (x.length === 11 && x.startsWith('34')) x = x.slice(2);
  return x.length >= 6 ? x : '';
}
const fullName = g => normName((g.n || '') + ' ' + (g.a || ''));
const first = t => normName(t).split(' ')[0] || '';
// Mismo correo o teléfono solo cuenta si el nombre no dice lo contrario (p. ej., una pareja que comparte teléfono).
function nameFits(g, r) {
  const a = normName(g.n).split(' ').filter(Boolean), b = normName(r.n).split(' ').filter(Boolean);
  if (!a.length || !b.length) return true;
  return a.includes(b[0]) || b.includes(a[0]);
}
export function findGuest(gl, r) {
  const mail = normMail(r.mail), tel = normTel(r.tel), name = fullName(r);
  return (mail && gl.find(g => normMail(g.mail) === mail && nameFits(g, r))) ||
    (tel && gl.find(g => normTel(g.tel) === tel && nameFits(g, r))) ||
    (name && gl.find(g => fullName(g) === name)) || null;
}

export function applyRsvp(E, r) {
  const n = r.n || '',
    a = r.a || '',
    mail = r.mail || '';
  let g = findGuest(E.gl, r);
  if (!g) {
    g = {
      n,
      a,
      tel: '',
      mail: '',
      rsvp: 'Pendiente',
      menu: '',
      vino: 0
    };
    E.gl.push(g);
  }
  Object.assign(g, {
    a: g.a || a,
    tel: r.tel && normTel(r.tel) !== normTel(g.tel) ? r.tel : g.tel || r.tel || '',
    mail: mail || g.mail,
    rsvp: r.rsvp,
    via: 1,
    // Lo que la invitación no pregunta llega sin dato: se queda lo que ya hubiera apuntado.
    plus: r.rsvp !== 'Sí' ? 0 : r.plus == null ? +g.plus || 0 : +r.plus || 0,
    menu: r.rsvp === 'Sí' ? r.menu || g.menu : g.menu,
    note: r.note == null ? g.note || '' : r.note
  });
  return g;
}

export const defMsg = e => `¡Hola! Nos encantaría que nos acompañaras en ${e.name}, el ${d(e.date).toLocaleDateString('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})}${lugarInv(e) ? ' en ' + lugarInv(e) : ''}. Por favor, confírmanos tu asistencia${limiteInv(e) ? ' hasta el ' + diaMes(limiteInv(e)) : ''}.`;

