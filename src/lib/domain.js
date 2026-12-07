// Lógica de negocio: análisis de lo que falta, progreso, estados de tareas, planes, enlaces de invitación.
import { AREAS, COL, PAL, PLANS, TODAY, TPL } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { d, days, fmt, slugify } from './format.js';
import { S } from '../state/store.js';

// Color propio de cada evento (para distinguirlos en calendario, tarjetas y listas).
export const evCol = e => PAL[Math.max(0, EVENTS.indexOf(e)) % PAL.length];

export const hasB = e => e.hasBudget !== undefined ? e.hasBudget : e.budget > 0;

export const stOf = t => t[3] ? 'Hecha' : t[5] === 'En curso' ? 'En curso' : 'Pendiente';

export const who = id => S.TEAM.find(c => c.id === id);

export const nameOf = id => who(id)?.n || 'Sin asignar';

export const idOf = n => S.TEAM.find(c => c.n === n)?.id || '';

export const PL = () => PLANS.find(x => x.k === S.USER.plan) || PLANS[2];

export const rank = () => PLANS.indexOf(PL());

export const activeEv = () => EVENTS.filter(e => d(e.date) >= TODAY).length;

export function storageUsed() {
  let n = 0;
  EVENTS.forEach(e => {
    (e.insp || []).forEach(f => n += (f.data || '').length * .75);
    (e.docs || []).forEach(f => n += f.size || (f.data || '').length * .75);
  });
  return n;
}

export function analyse(e) {
  const miss = [],
    score = {};
  AREAS.forEach(a => score[a] = [0, 0]);
  e.tasks.forEach(([t, a, due, done]) => {
    score[a][1]++;
    if (done) score[a][0]++;else {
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
  const need = e.need || (TPL[e.type] || {
    v: []
  }).v;
  need.forEach(c => {
    const v = e.vendors.find(x => x[1] === c);
    score.Proveedores[1]++;
    if (v && v[2] === 'Contratado') score.Proveedores[0]++;else miss.push({
      hi: 1,
      t: 'Falta proveedor de ' + c.toLowerCase(),
      s: v ? 'Hay presupuesto de ' + v[0] + ', sin contratar' : (e.need ? 'Hace falta para este evento' : 'Imprescindible para un evento de tipo ' + e.type.toLowerCase())
    });
  });
  const pend = e.gl.filter(p => p.rsvp === 'Pendiente').length;
  score.Invitados[1] += e.gl.length;
  score.Invitados[0] += e.gl.length - pend;
  if (pend) miss.push({
    hi: 0,
    t: pend + ' invitados sin confirmar asistencia',
    s: 'Invitados · envía recordatorio'
  });
  const spent = e.vendors.reduce((s, v) => s + v[3], 0),
    paid = e.vendors.reduce((s, v) => s + v[4], 0);
  score.Presupuesto[1]++;
  if (!(e.budget > 0) || spent <= e.budget) score.Presupuesto[0]++;else miss.push({
    hi: 1,
    t: 'Presupuesto superado en ' + fmt(spent - e.budget),
    s: 'Presupuesto · revisa partidas'
  });
  score.Logística[1]++;
  if (e.sched.length >= 3) score.Logística[0]++;else miss.push({
    hi: 0,
    t: 'Cronograma del día sin completar',
    s: 'Logística'
  });
  miss.sort((a, b) => b.hi - a.hi);
  return {
    miss,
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
      kind: t[3] ? 'done' : d(t[2]) < TODAY ? 'late' : 'task',
      t: t[0],
      ev: e.name,
      i,
      k,
      c: evCol(e)
    }));
  });
  return out;
}

export const INV_BASE = location.origin + location.pathname;

export const slugOf = e => e.slug || slugify(invTitle(e));

export const invTitle = e => e.invTitle || e.name;

// Con cuenta, cada evento tiene un enlace público con su código secreto (/i/<código>/<final>), que se abre sin registrarse.
// En modo demostración el enlace solo funciona en este navegador.
export const invLink = (e, slug = slugOf(e)) => e.invTok ? location.origin + '/i/' + e.invTok + '/' + slug : INV_BASE + '#' + slug;

// Pasa una respuesta de la invitación a la lista de invitados: si ya está (por email o por nombre y apellidos) la actualiza.
export function applyRsvp(E, r) {
  const n = r.n || '',
    a = r.a || '',
    mail = r.mail || '';
  let g = E.gl.find(x => mail && x.mail && x.mail.toLowerCase() === mail.toLowerCase() || x.n.toLowerCase() === n.toLowerCase() && (x.a || '').toLowerCase() === a.toLowerCase());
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
    tel: r.tel || g.tel,
    mail: mail || g.mail,
    rsvp: r.rsvp,
    via: 1,
    plus: r.rsvp === 'Sí' ? +r.plus || 0 : 0,
    menu: r.rsvp === 'Sí' ? r.menu || g.menu : g.menu,
    note: r.note || ''
  });
  return g;
}

export const defMsg = e => `¡Hola! Nos encantaría que nos acompañaras en ${e.name}, el ${d(e.date).toLocaleDateString('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})}${e.place ? ' en ' + e.place : ''}. Por favor, confírmanos tu asistencia.`;

