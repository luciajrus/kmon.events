// Análisis del texto libre con el que se describe un evento ("página en blanco").
// analyzeBrief() intenta primero la IA (/api/analizar-evento) y, si no está disponible,
// usa parseLocal(), un análisis sencillo sin IA que reconoce fechas, personas,
// presupuesto, temática, tipo de evento y necesidades habituales.
import { AREAS, TODAY, TPL } from '../config/constants.js';
import { iso } from './format.js';

export const TYPES = ['Boda', 'Corporativo', 'Cumpleaños', 'Conferencia', 'Fiesta', 'Otro'];

export async function analyzeBrief(text) {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 45000);
    const r = await fetch('/api/analizar-evento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, today: iso(TODAY) }),
      signal: ctl.signal
    });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      if (j && j.data) return { source: 'ia', ...normalize(j.data, text) };
    }
  } catch (e) {
    // Sin conexión con el servidor o sin IA: seguimos con el análisis local.
  }
  return { source: 'local', ...normalize(parseLocal(text), text) };
}

// Deja los datos (vengan de la IA o del análisis local) en la forma que usa la app.
export function normalize(d, text) {
  const guests = Math.max(0, Math.round(+d.guests || 0));
  const per = Math.max(0, +d.budgetPerPerson || 0);
  let budget = Math.max(0, Math.round(+d.budget || 0));
  if (!budget && per && guests) budget = Math.round(per * guests);
  const type = TYPES.includes(d.type) ? d.type : 'Otro';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '';
  const seen = new Set();
  const tasks = (Array.isArray(d.tasks) ? d.tasks : []).map(x => ({
    t: String(x.t || '').trim(),
    area: AREAS.includes(x.area) ? x.area : 'Logística',
    daysBefore: Number.isFinite(+x.daysBefore) ? Math.round(+x.daysBefore) : 14
  })).filter(x => x.t && !seen.has(x.t.toLowerCase()) && seen.add(x.t.toLowerCase()));
  const vseen = new Set();
  const vendors = (Array.isArray(d.vendors) ? d.vendors : []).map(v => cap(String(v).trim())).filter(v => v && !vseen.has(v.toLowerCase()) && vseen.add(v.toLowerCase()));
  return {
    name: String(d.name || '').trim() || fallbackName(type, d.tema),
    type,
    date,
    place: String(d.place || '').trim(),
    guests,
    budgetPerPerson: per,
    budget,
    tema: String(d.tema || '').trim(),
    tasks,
    vendors,
    brief: text
  };
}

/* ---------- Análisis local, sin IA ---------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const TYPE_WORDS = [
  ['Boda', /\b(boda|enlace|casamos|casarnos|nos casamos)\b/],
  ['Cumpleaños', /\b(cumple(años)?|cumplo|aniversario)\b/],
  ['Conferencia', /\b(conferencia|congreso|jornadas?|ponencias?|simposio|seminario)\b/],
  ['Corporativo', /\b(empresa|corporativ[oa]|kick-?off|team ?building|clientes|equipo de ventas|presentación de producto)\b/],
  ['Fiesta', /\b(fiesta|celebración|party|despedida|cena|comida|guateque|reunión)\b/]
];

const THEMES = ['Halloween', 'Navidad', 'Nochevieja', 'Carnaval', 'Años 20', 'Años 80', 'Años 90', 'Hawaiana', 'Tropical', 'Ibicenca', 'Mexicana', 'Hollywood', 'Gatsby', 'Disney', 'Harry Potter', 'Piratas', 'Princesas', 'Superhéroes', 'Safari', 'Vintage', 'Boho', 'Rústica', 'Jardín', 'Blanco y negro', 'Neón', 'Medieval', 'Circo', 'San Valentín', 'Feria', 'Western'];

// Necesidades habituales: palabras que las delatan, tarea, área, días antes y categoría de proveedor.
const NEEDS = [
  [/\b(lugar|local|sitio|salón|salon|finca|espacio|sala|restaurante)\b/, n => 'Buscar y reservar el lugar' + (n ? ` (para ${n} personas)` : ''), 'Lugar', 60, ''],
  [/\b(comida|catering|cena|almuerzo|menú|menu|picoteo|aperitivos?|canapés)\b/, n => 'Contratar la comida' + (n ? ` para ${n} personas` : ''), 'Proveedores', 30, 'Catering'],
  [/\b(bebidas?|barra|cócteles|cocteles|vino|cerveza)\b/, n => 'Organizar las bebidas' + (n ? ` para ${n} personas` : ''), 'Proveedores', 14, 'Bebidas'],
  [/\b(mesas?|sillas?|mobiliario)\b/, n => 'Conseguir mesas y sillas' + (n ? ` para ${n} personas` : ''), 'Logística', 21, 'Mobiliario'],
  [/\b(decoración|decoracion|decorar|adornos|globos|flores)\b/, () => 'Preparar la decoración', 'Logística', 10, 'Decoración'],
  [/\b(música|musica|dj|grupo|banda|playlist)\b/, () => 'Contratar la música', 'Proveedores', 30, 'Música'],
  [/\b(fotógraf[oa]|fotografo|fotos|vídeo|video)\b/, () => 'Contratar fotografía y vídeo', 'Proveedores', 45, 'Fotografía'],
  [/\b(tarta|pastel|postre)\b/, () => 'Encargar la tarta', 'Proveedores', 10, 'Tarta'],
  [/\b(invitaciones|invitar|invitación)\b/, () => 'Enviar las invitaciones', 'Comunicación', 21, ''],
  [/\b(transporte|autobús|autobus|parking|aparcamiento)\b/, () => 'Organizar el transporte', 'Logística', 21, 'Transporte'],
  [/\b(disfraz|disfraces)\b/, () => 'Avisar del código de disfraz a los invitados', 'Comunicación', 14, ''],
  [/\b(sonido|micrófono|proyector|audiovisuales|pantalla)\b/, () => 'Contratar sonido y audiovisuales', 'Proveedores', 30, 'Audiovisuales'],
  [/\b(animación|animador|actividades|juegos|photocall)\b/, () => 'Preparar animación y actividades', 'Logística', 14, 'Animación']
];

export function parseLocal(text) {
  const raw = String(text || '');
  const low = raw.toLowerCase();
  const num = s => +String(s).replace(/\./g, '').replace(',', '.');

  // Personas
  let guests = 0;
  const g = low.match(/(\d[\d.]*)\s*(personas|invitad[oa]s|asistentes|niñ[oa]s|adultos|pax|comensales|participantes)/);
  if (g) guests = Math.round(num(g[1]));
  else {
    const g2 = low.match(/(?:para|somos|seremos|unas?|unos)\s+(\d[\d.]*)\b(?!\s*(?:€|euros|de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)))/);
    if (g2) guests = Math.round(num(g2[1]));
  }

  // Presupuesto por persona y total
  let budgetPerPerson = 0;
  let budget = 0;
  const PER = '(?:de\\s+presupuesto\\s*)?(?:por|\\/|cada|a\\s+la)\\s*(?:persona|cabeza|invitad[oa]|asistente|pax|uno|una)';
  const pp = low.match(new RegExp('(\\d[\\d.,]*)\\s*(?:€|euros?|eur)\\s*' + PER));
  if (pp) budgetPerPerson = num(pp[1]);
  const perAfter = i => new RegExp('^\\s*(?:€|euros?|eur)?\\s*' + PER).test(low.slice(i));
  for (const re of [/presupuesto(?:\s+total)?(?:\s+(?:de|es|son|ronda|:))*\s*(?:unos?\s+|de\s+)?(\d[\d.,]*)\s*(k|mil)?/g, /(\d[\d.,]*)\s*(k|mil)?\s*(?:€|euros?)\s*(?:en total|de presupuesto(?!\s*(?:por|\/|cada|a la))|para todo)/g]) {
    for (const m of low.matchAll(re)) {
      const end = m.index + m[0].length;
      if (!perAfter(end)) {
        budget = num(m[1]) * (m[2] ? 1000 : 1);
        break;
      }
    }
    if (budget) break;
  }
  if (budget && budgetPerPerson && budget === budgetPerPerson) budget = 0;

  // Fecha
  const date = findDate(low);

  // Temática
  let tema = '';
  const tm = raw.match(/tem[áa]tica\s*(?:de|es|será|sera|:)?\s*([^.,;\n]{2,40})/i);
  if (tm) tema = cap(tm[1].trim().replace(/^(de|del|la|el)\s+/i, ''));
  if (!tema) {
    const th = THEMES.find(t => low.includes(t.toLowerCase()));
    if (th) tema = th;
  }

  // Tipo
  const tw = TYPE_WORDS.find(([, re]) => re.test(low));
  const type = tw ? tw[0] : tema ? 'Fiesta' : 'Otro';

  // Lugar concreto ("en el/la ...", "en casa de ...")
  let place = '';
  const pl = raw.match(/\b(?:en|lugar:)\s+((?:el|la|los|las|casa de|la finca|el restaurante)\s+[A-ZÁÉÍÓÚÑ][^.,;\n]{2,40})/);
  if (pl) place = pl[1].trim().replace(/^(el|la|los|las)\s+/, '');

  // Checklist y proveedores
  const tasks = [];
  const vendors = [];
  const add = (t, area, daysBefore) => {
    if (!tasks.some(x => x.area === area && similar(x.t, t))) tasks.push({ t, area, daysBefore });
  };
  NEEDS.forEach(([re, t, area, days, ven]) => {
    if (re.test(low)) {
      add(t(guests), area, days);
      if (ven) vendors.push(ven);
    }
  });
  if (tema) add(`Definir la decoración y el ambiente de la temática ${tema}`, 'Logística', 21);
  (TPL[type] ? TPL[type].t : []).forEach(([t, area, days]) => add(t, area, days));
  if (TPL[type]) TPL[type].v.forEach(v => vendors.includes(v) || vendors.push(v));
  if (guests) add('Confirmar asistencia de los invitados', 'Invitados', 7);
  if (budget || budgetPerPerson) add('Repasar gastos y pagos pendientes', 'Presupuesto', 3);
  if (!tasks.some(x => x.area === 'Lugar') && !place) tasks.unshift({ t: 'Decidir dónde se celebra', area: 'Lugar', daysBefore: 45 });

  // Nombre a partir del texto ("boda de Ana y Luis", "cumpleaños de Pablo")
  let name = '';
  const nm = raw.match(/\b(boda|cumple(?:años)?|fiesta|despedida|cena|comida|aniversario|jubilación)\s+(?:de|del)\s+([A-ZÁÉÍÓÚÑ][\wáéíóúñ]+(?:\s+(?:y|e)\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)?)/i);
  if (nm && /^[A-ZÁÉÍÓÚÑ]/.test(nm[2])) name = cap(nm[1].toLowerCase().replace(/^cumple$/, 'cumpleaños')) + ' de ' + nm[2];

  return { name, type, date, place, guests, budgetPerPerson, budget, tema, tasks, vendors };
}

function findDate(low) {
  let m = low.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = low.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return build(+m[1], +m[2] - 1, m[3]);
  m = low.match(new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${MESES.join('|')})(?:\\s+(?:de|del)\\s+(\\d{4}))?`));
  if (m) return build(+m[1], MESES.indexOf(m[2]), m[3]);
  if (/halloween/.test(low)) return build(31, 9);
  if (/nochevieja/.test(low)) return build(31, 11);
  if (/nochebuena/.test(low)) return build(24, 11);
  if (/san valent[ií]n/.test(low)) return build(14, 1);
  return '';
}

function build(day, month, year) {
  let y = year ? +year : TODAY.getFullYear();
  if (year && y < 100) y += 2000;
  let dt = new Date(Date.UTC(y, month, day));
  if (!year && dt < TODAY) dt = new Date(Date.UTC(y + 1, month, day));
  return iso(dt);
}

function similar(a, b) {
  const k = s => s.toLowerCase().split(/\s+/).filter(w => w.length > 4);
  const kb = k(b);
  return k(a).some(w => kb.includes(w));
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function fallbackName(type, tema) {
  if (tema) return type === 'Otro' || type === 'Fiesta' ? 'Fiesta de ' + tema.replace(/^(de|del)\s+/i, '') : type + ' temática ' + tema;
  return type === 'Otro' ? 'Nuevo evento' : type === 'Fiesta' ? 'Nueva fiesta' : type;
}
