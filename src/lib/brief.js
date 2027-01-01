// Análisis del texto libre con el que se describe un evento ("página en blanco"). Funciona en el navegador, sin IA
// (decidido por la dueña el 2027-01-02): reconoce nombre, categoría, fecha, hora, lugar, personas, presupuesto,
// temática, lo que hace falta, lo que ya está hecho y lo que no se quiere, y lo junta con las tareas
// predeterminadas de cada categoría (TPL en src/config/constants.js).
import { AREAS, TODAY, TPL } from '../config/constants.js';
import { iso } from './format.js';

export const TYPES = Object.keys(TPL);

export const analyzeBrief = text => normalize(parseLocal(text), text);

const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

// Deja los datos en la forma que usa la revisión.
export function normalize(x, text) {
  const guests = Math.max(0, Math.round(+x.guests || 0)),
    per = Math.max(0, +x.budgetPerPerson || 0);
  const seen = new Set(),
    vseen = new Set();
  return {
    ...x,
    type: TYPES.includes(x.type) ? x.type : 'Otro',
    guests,
    budgetPerPerson: per,
    budget: Math.max(0, Math.round(+x.budget || per * guests || 0)),
    tasks: x.tasks.filter(t => t.t && AREAS.includes(t.area) && !seen.has(t.t.toLowerCase()) && seen.add(t.t.toLowerCase())),
    vendors: x.vendors.filter(v => !vseen.has(v.toLowerCase()) && vseen.add(v.toLowerCase())),
    brief: text
  };
}

// Cronograma con el que nace el evento: la hora de inicio y las demás horas que se hayan escrito.
// La primera hora del cronograma es la que enseñan la ficha y la invitación.
const EMPIEZA = { Boda: 'la boda', Corporativo: 'el acto', Cumpleaños: 'el cumpleaños', Conferencia: 'la conferencia', Cena: 'la cena', Comida: 'la comida', Fiesta: 'la fiesta', Bautizo: 'el bautizo', Comunión: 'la comunión', Despedida: 'la despedida' };
export function schedFrom(x, hora, type) {
  if (!hora) return [];
  const rest = (x.horas || []).filter(([h]) => h > hora && h !== x.hora);
  const first = (x.horas || []).find(([h]) => h === x.hora);
  return [[hora, first && first[1] || 'Empieza ' + (EMPIEZA[type] || 'el evento')], ...rest.map(([h, t]) => [h, t || 'Siguiente momento'])];
}

/* ---------- Texto y números ---------- */

// Minúsculas y sin tildes, letra a letra, para que cada posición coincida con la del texto original.
const fold = s => Array.from({ length: s.length }, (_, i) => /ñ/i.test(s[i]) ? 'ñ' : (s[i].normalize('NFD')[0].toLowerCase()[0] || ' ')).join('').replace(/[\u2018\u2019]/g, "'");

const NUMS = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, mil: 1000 };
const W = '(?:' + Object.keys(NUMS).sort((a, b) => b.length - a.length).join('|') + ')';
const N = `(?:\\d+(?:[.,]\\d+)*|${W}(?:\\s+(?:y\\s+)?${W})*)(?![\\wñ])`;

function num(s) {
  s = String(s).trim();
  if (/^\d/.test(s)) return +s.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.') || 0;
  let n = 0;
  s.split(/\s+/).forEach(w => {
    if (w === 'mil') n = (n || 1) * 1000;
    else n += NUMS[w] || 0;
  });
  return n;
}

/* ---------- Fecha ---------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = '(?:' + MESES.join('|') + '|setiembre)';
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DIA = '(?:' + DIAS.join('|') + ')';
const mesN = m => m === 'setiembre' ? 8 : MESES.indexOf(m);
const FIESTAS = [[/\bhalloween\b/, 31, 9], [/\bnochevieja\b|\bfin de año\b/, 31, 11], [/\bnochebuena\b/, 24, 11], [/\bdia de navidad\b/, 25, 11], [/\bsan valentin\b/, 14, 1], [/\b(?:noche|dia) de reyes\b/, 5, 0], [/\bnoche de san juan\b/, 23, 5]];

// Día y mes a fecha; sin año, la próxima vez que llegue. Vacío si ese día no existe (31 de junio).
function build(day, month, year) {
  let y = year ? +year : TODAY.getUTCFullYear();
  if (year && y < 100) y += 2000;
  let x = new Date(Date.UTC(y, month, day));
  if (x.getUTCMonth() !== month) return '';
  if (!year && x < TODAY) x = new Date(Date.UTC(y + 1, month, day));
  return iso(x);
}
const inDays = n => iso(new Date(+TODAY + n * 864e5));
const nextDow = k => (k - TODAY.getUTCDay() + 7) % 7 || 7;

// Devuelve [fecha, lo escrito]. Si solo se dice el mes, la fecha va vacía y queda lo escrito.
function findDate(low) {
  let m;
  // "del 3 al 5 de mayo", "los días 3 y 4 de mayo": cuenta el primer día
  if (m = low.match(new RegExp(`\\b(\\d{1,2})\\s*(?:y|al|a|-)\\s*(?:el\\s+)?\\d{1,2}\\s+(?:de\\s+)?(${MES})\\b(?:\\s*(?:de|del|,)?\\s*(20\\d{2}))?`))) return [build(+m[1], mesN(m[2]), m[3]), m[0]];
  if (m = low.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)) return [build(+m[3], m[2] - 1, m[1]), m[0]];
  if ((m = low.match(/\b(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})\b/) || low.match(/\b(\d{1,2})(\/)(\d{1,2})\b(?!\/)/)) && m[3] >= 1 && m[3] <= 12) return [build(+m[1], m[3] - 1, m[4]), m[0]];
  if (m = low.match(new RegExp(`(?<![\\d.,])(\\d{1,2}|primero|${W}(?:\\s+y\\s+${W})?)[ºo°]?\\s+(?:de\\s+)?(${MES})\\b(?:\\s*(?:de|del|,)?\\s*(20\\d{2}))?`))) {
    const day = m[1] === 'primero' ? 1 : num(m[1]);
    if (day >= 1 && day <= 31) return [build(day, mesN(m[2]), m[3]), m[0]];
  }
  if (m = low.match(new RegExp(`\\b(primer|segundo|tercer|cuarto|ultimo)\\s+(${DIA})\\s+de\\s+(${MES})(?:\\s+(?:de|del)\\s+(20\\d{2}))?`))) {
    const mes = mesN(m[3]), k = DIAS.indexOf(m[2]), pos = ['primer', 'segundo', 'tercer', 'cuarto'].indexOf(m[1]);
    const at = y => {
      if (pos < 0) {
        const last = new Date(Date.UTC(y, mes + 1, 0));
        return new Date(+last - (last.getUTCDay() - k + 7) % 7 * 864e5);
      }
      return new Date(Date.UTC(y, mes, 1 + (k - new Date(Date.UTC(y, mes, 1)).getUTCDay() + 7) % 7 + pos * 7));
    };
    let x = at(+m[4] || TODAY.getUTCFullYear());
    if (!m[4] && x < TODAY) x = at(TODAY.getUTCFullYear() + 1);
    return [iso(x), m[0]];
  }
  for (const [re, day, mes] of FIESTAS) if (m = low.match(re)) return [build(day, mes), m[0]];
  if (/\bpasado mañana\b/.test(low)) return [inDays(2), 'pasado mañana'];
  if (m = low.match(new RegExp(`\\b(?:dentro de|en)\\s+(${N})\\s+(dias?|semanas?|mes(?:es)?)\\b`))) {
    const n = num(m[1]);
    if (m[2][0] !== 'm') return [inDays(n * (m[2][0] === 's' ? 7 : 1)), m[0]];
    const last = new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth() + n + 1, 0));
    return [iso(new Date(Math.min(+last, Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth() + n, TODAY.getUTCDate())))), m[0]];
  }
  if (m = low.match(new RegExp(`\\b${DIA}\\b(?:\\s+(?:dia\\s+)?(\\d{1,2})(?![\\d:.]|\\s*(?:h\\b|personas|invitad)))?`))) {
    const k = DIAS.indexOf(m[0].split(' ')[0]);
    if (m[1]) return [dayOfMonth(+m[1], k), m[0]];
    // "los sábados" no es una fecha
    if (!new RegExp(`\\blos\\s+${m[0]}`).test(low)) return [inDays(nextDow(k)), m[0]];
  }
  if (m = low.match(/\b(?:el\s+)?dia\s+(\d{1,2})\b/)) return [dayOfMonth(+m[1]), m[0]];
  if (/\b(?:hoy|esta noche|esta tarde)\b/.test(low)) return [inDays(0), 'hoy'];
  if (/(?<!la )(?<!esta )\bmañana\b/.test(low)) return [inDays(1), 'mañana'];
  if (m = low.match(new RegExp(`\\b(?:(?:a\\s+)?(?:principios|mediados|finales)\\s+de|en|para|el mes de)\\s+(${MES}|primavera|verano|otoño|invierno|navidad(?:es)?)\\b(?:\\s+(?:de|del)\\s+20\\d{2})?`))) return ['', m[0]];
  return ['', ''];
}

// "El sábado 16" o "el día 16": el próximo mes en que ese número cuadre (y caiga en ese día de la semana).
function dayOfMonth(n, dow) {
  if (n < 1 || n > 31) return '';
  for (let i = 0; i < 400; i++) {
    const x = new Date(+TODAY + i * 864e5);
    if (x.getUTCDate() === n && (dow == null || x.getUTCDay() === dow)) return iso(x);
  }
  return '';
}

/* ---------- Horas ---------- */

const MOMENTOS = [[/\bceremonia\b|\bmisa\b/, 'Ceremonia'], [/\bcoctel\b|\baperitivo\b/, 'Cóctel'], [/\bbanquete\b/, 'Banquete'], [/\bcena\b|\bcenar\b|\bcenamos\b/, 'Cena'], [/\bcomida\b|\bcomer\b|\bcomemos\b|\balmuerzo\b/, 'Comida'], [/\btarta\b/, 'Tarta'], [/\bbrindis\b/, 'Brindis'], [/\bbaile\b|\bdj\b|\bmusica\b|\bconcierto\b/, 'Música y baile'], [/\bfiesta\b/, 'Fiesta'], [/\bllegada\b|\bllegan\b|\bllegamos\b|\bquedamos\b/, 'Llegada'], [/\bcharla\b|\bponencia\b|\bpresentacion\b/, 'Presentación'], [/\bautobus\b/, 'Salida del autobús']];

function findTimes(low, type) {
  const noche = ['Cena', 'Fiesta', 'Despedida'].includes(type),
    dia = ['Conferencia', 'Corporativo', 'Bautizo', 'Comunión', 'Boda'].includes(type);
  const H = `(\\d{1,2}|${W})`,
    PARTE = '(?:\\s*(?:de|por|en)\\s+la\\s+(mañana|tarde|noche|madrugada))?',
    COLA = '(?![\\wñ€%]|[.,/]\\d|\\s+(?:y\\s+\\w+\\s+)?(?:personas|invitad|euros|mesas|sillas|niñ|adultos|amig|familia|de\\s+' + MES + '))';
  const re = new RegExp(`\\b(?:(a|hasta|desde|sobre|hacia|de|y|son)\\s+)?(?:sobre\\s+)?las?\\s+${H}(?:\\s*[:.h]\\s*(\\d{2}))?(?:\\s+(y media|y cuarto|menos cuarto|y diez|y veinte|menos diez|menos veinte))?(?:\\s*(pm|am|p\\.m\\.?|a\\.m\\.?|h|hrs|horas))?${PARTE}${COLA}|(?<![\\d.,:/])(\\d{1,2})(?::(\\d{2})|[.h](\\d{2})(?=\\s*h\\b))?\\s*(pm|am|p\\.m\\.?|a\\.m\\.?|h|hrs)?${PARTE}${COLA}`, 'g');
  // "de 17 a 20h": la primera también es una hora
  low = low.replace(/\bde (\d{1,2}) a (?=\d{1,2}(?::\d{2})?\s*(?:h\b|de la (?:mañana|tarde|noche)))/g, (t, h) => (h + 'h a ').padEnd(t.length));
  const MIN = { 'y media': 30, 'y cuarto': 15, 'menos cuarto': -15, 'y diez': 10, 'y veinte': 20, 'menos diez': -10, 'menos veinte': -20 };
  const global = (low.match(/\b(?:por la|esta) (mañana|tarde|noche)\b/) || [])[1];
  const out = [];
  for (const m of low.matchAll(re)) {
    const suelta = m[2] == null;
    // Un número suelto solo es una hora si lleva minutos, "h", "pm" o "de la tarde".
    if (suelta && !(m[8] || m[9] || m[10] || m[11])) continue;
    if (suelta && /\b(?:dura|durara|durante|unas|en|cada)\s+$/.test(low.slice(0, m.index))) continue;
    if (!suelta && !(m[1] || m[3] || m[4] || m[5] || m[6])) continue;
    let h = num(m[2] ?? m[7]),
      min = +(m[3] || m[8] || m[9] || 0) + (MIN[m[4]] || 0);
    const ap = (m[5] || m[10] || '')[0],
      parte = m[6] || m[11] || (ap === 'p' ? 'tarde' : ap === 'a' ? 'mañana' : '') || (h <= 12 ? global : '');
    if (h > 24 || min > 59) continue;
    if (h === 24) h = 0;
    if (h >= 1 && h <= 12 && !/^0/.test(m[2] ?? m[7])) {
      if (parte === 'tarde') h = h === 12 ? 12 : h + 12;
      else if (parte === 'noche') h = h === 12 ? 0 : h < 5 ? h : h + 12;
      else if (parte === 'madrugada') h = h === 12 ? 0 : h;
      else if (!parte && m[1] !== 'hasta' && (h <= 7 || h < 12 && noche || h <= 9 && !dia)) h += 12;
      else if (!parte && m[1] === 'hasta' && h >= 5 && h < 12) h += 12;
    }
    const tot = ((h * 60 + min) % 1440 + 1440) % 1440;
    out.push({ h: String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0'), a: m.index, b: m.index + m[0].length, fin: m[1] === 'hasta' || !!out.length && /^\s*(?:a|-|hasta)?\s*$/.test(low.slice(out[out.length - 1].b, m.index)) && (m[1] === 'a' || /\ba\s*$|-\s*$/.test(low.slice(0, m.index))) });
  }
  // Qué pasa a cada hora: primero lo que viene detrás ("a las 14 comida") y, si no, lo de delante ("la comida a las 14").
  const label = s => (MOMENTOS.find(([re]) => re.test(s)) || [])[1] || '';
  out.forEach((x, i) => {
    const post = low.slice(x.b, out[i + 1] ? out[i + 1].a : undefined).split(/[,.;\n]|\sy\s/)[0],
      pre = low.slice(i ? out[i - 1].b : 0, x.a).split(/[,.;\n]|\sy\s/).pop();
    x.t = x.fin ? 'Fin' : label(post) || label(pre);
  });
  return out;
}

/* ---------- Lugar y nombre ---------- */

const SITIO = /^(?:mi |su |nuestra? |tu )?(?:c\/|casa|parador|finca|restaurante|hotel|hostal|salon|salones|bar|bodegas?|masia|cortijo|hacienda|palacio|castillo|playa|parque|jardin|jardines|terraza|local|nave|iglesia|ermita|catedral|museo|teatro|club|chalet|chale|oficinas?|azotea|villa|pazo|pabellon|centro|polideportivo|camping|granja|barco|ayuntamiento|sala|auditorio|campo|piscina|plaza|calle|avenida|paseo|asador|taberna|meson|sidreria|cafeteria|discoteca|pub|patio|garaje|colegio|instituto|universidad|biblioteca|monasterio|convento|torre|molino|lago|casino|cafe|espacio|refugio|albergue|trastero|merendero|txoko|caseta|pueblo)(?![a-zñ])/;
const CIUDAD = /^(?:madrid|barcelona|valencia|sevilla|zaragoza|malaga|murcia|palma|bilbao|alicante|cordoba|valladolid|vigo|gijon|granada|vitoria|elche|oviedo|cartagena|pamplona|almeria|burgos|santander|albacete|castellon|logroño|badajoz|salamanca|huelva|lleida|tarragona|leon|cadiz|jerez|jaen|ourense|girona|lugo|caceres|melilla|ceuta|guadalajara|toledo|pontevedra|palencia|ciudad real|zamora|avila|cuenca|huesca|segovia|soria|teruel|san sebastian|donostia|santiago|la coruña|a coruña|coruña|ibiza|menorca|mallorca|tenerife|las palmas|marbella|ronda|lisboa|oporto|paris|roma|londres)\b/;
const NO_SITIO = new RegExp(`^(?:un[ao]?s?\\b|algun|cualquier|\\d|${MES}\\b|${W}\\s|primavera|verano|otoño|invierno|navidad|semana santa|total|principio|general|familia|pareja|grupo|efectivo|cuanto|torno|punto|directo|vivo|honor|plan|fin|fiestas|caso|cuenta|mente|comun|serio|marcha|euros|el que|la que|lo que|los que|las que|la tarde|la noche|la mañana|el mes|el aire|la mente|blanco|negro|color|tonos|nuestro honor|su honor|que)(?![a-zñ])`);
const STOP = new RegExp(`[,.;:\\n()!?"«»—–]|\\s-\\s|\\s(?:a\\s+las?\\s|a\\s+medi|al\\s+aire|sobre\\s|para\\b|con\\b|sin\\b|desde\\s|hasta\\s|que\\b|donde\\b|porque\\b|por\\s|cuando\\b|(?:el|este|esta|proximo|los|las|del)\\s+(?:dias?\\b|finde\\b|proximo|\\d|primer|segundo|tercer|cuarto|ultimo|fin\\b|noche|tarde|mes|${DIA})|${DIA}\\b|hoy\\b|mañana\\b|dia\\s|\\d|somos\\b|seremos\\b|son\\b|sera\\b|es\\b|hay\\b|habra\\b|tematica|de\\s+\\d|de\\s+tematica|de\\s+${MES}|en\\b|pero\\b|queremos|necesit|tenemos|tengo|ya\\b|estan?\\b|o\\b|dentro\\b|presupuesto|unas?\\b|unos\\b|${N}\\s+(?:personas|invitad))`);

// Trozo del texto desde i hasta donde deja de ser un nombre. "y" solo une nombres propios ("Ana y Luis", "Sol y Luna").
function phrase(raw, low, i, gente) {
  const rest = low.slice(i);
  let end = rest.search(STOP);
  if (end < 0) end = rest.length;
  const calle = /^(?:la |el )?(?:calle|avenida|plaza|paseo|c\/)(?![a-zñ])/.test(rest) && rest.slice(end).match(/^,?\s+(?:n\S*\s+)?\d+(?!\s*(?:personas|invitad|de\b|€|euros))/);
  if (calle) end += calle[0].length;
  const re = /\s(?:y|e)\s+/g;
  let m;
  while ((m = re.exec(rest)) && m.index < end) {
    const a = raw.slice(i, i + m.index).split(/\s+/).pop(), b = raw.slice(i + m.index + m[0].length);
    const propio = /^\p{Lu}/u.test(a) && /^\p{Lu}/u.test(b);
    const solo = gente && fold(b).match(/^[a-zñ]+/) && end - m.index - m[0].length === fold(b).match(/^[a-zñ]+/)[0].length;
    if (!propio && !solo) {
      end = m.index;
      break;
    }
  }
  return raw.slice(i, i + end).trim();
}

const PEQ = /^(?:de|del|la|las|el|los|y|e|a|al|en|mi|mis|su|sus|tu|tus|nuestr[oa]s?)$/i;
// Nombre propio escrito en minúsculas: "casa lago" → "Casa Lago"; "casa de mis padres" se deja como "Casa de mis padres".
function title(s) {
  if (/\p{Lu}/u.test(s.slice(1)) || /(^|\s)(mi|mis|su|sus|tu|tus|nuestr[oa]s?)\s/i.test(s)) return cap(s);
  return cap(s.split(/\s+/).map(w => PEQ.test(w) ? w : cap(w)).join(' '));
}

function findPlace(raw, low) {
  let m = low.match(/\b(?:lugar|sitio|ubicacion|localizacion|direccion)\s*(?::|es|sera)\s*/);
  if (m) {
    const p = phrase(raw, low, m.index + m[0].length).replace(/^(?:en\s+)?(?:(?:el|la|los|las)\s+(?=\p{Ll}))?/u, '');
    if (p && !NO_SITIO.test(fold(p))) return [title(p), [], [fold(p)]];
  }
  const found = [];
  for (const x of low.matchAll(/\ben\s+/g)) {
    const i = x.index + x[0].length;
    let p = phrase(raw, low, i);
    if (!p || NO_SITIO.test(fold(p))) continue;
    // El artículo en minúscula se quita ("en el restaurante Botín"); en mayúscula es parte del nombre ("en La Terraza").
    p = p.replace(/^(?:el|la|los|las)\s+/, '');
    const f = fold(p), words = p.split(/\s+/);
    if (words.length > 8 || NO_SITIO.test(f)) continue;
    const antes = low.slice(0, x.index);
    let s = 0;
    if (SITIO.test(f)) s += 3;
    if (CIUDAD.test(f)) s += 2;
    if (/^\p{Lu}/u.test(p)) s += 2;
    if (/\b(?:sera|es|celebra\w*|hacemos|haremos|cena|comida|fiesta|boda|cumple(?:años)?|bautizo|comunion|evento|quedamos|vamos)\s*$/.test(antes) && words.length <= 4) s += 1;
    if (s) found.push({ p, f, s });
  }
  // Un sitio con su nombre, aunque no lleve "en" delante: "cena, restaurante Botín", "tenemos reservado el hotel Ritz".
  if (!found.some(x => x.s >= 3)) for (const x of low.matchAll(/(^|[,.;\n]\s*|\b(?:el|la|los|h|horas|tarde|noche|personas|invitados)\s+|\dh\s+)(?=(?:casa|finca|restaurante|hotel|masia|cortijo|hacienda|palacio|bodegas?|villa|salon|salones|asador|hostal)\s)/g)) {
    const p = phrase(raw, low, x.index + x[0].length);
    if (/\s/.test(p) && p.split(/\s+/).length <= 7) found.push({ p, f: fold(p), s: 3 });
  }
  if (!found.length) return ['', []];
  const best = found.reduce((a, b) => b.s > a.s ? b : a),
    city = found.find(x => x !== best && CIUDAD.test(x.f) && !best.f.includes(x.f));
  let out = /^casa$/.test(best.f) ? 'En casa' : title(best.p);
  // Ciudad detrás del nombre: "en la finca Los Olivos, Toledo" o "(Toledo)".
  const i = low.indexOf(best.f) + best.f.length,
    tras = low.slice(i).match(/^\s*[,(]\s*(?=[a-zñ])/),
    c = tras && low.slice(i + tras[0].length).match(CIUDAD);
  if (city) out += ', ' + title(city.p);
  else if (c) out += ', ' + title(raw.substr(i + tras[0].length, c[0].length));
  return [out, found.filter(x => x !== best && x !== city).map(x => title(x.p)), [best, ...found.filter(x => x !== best)].map(x => x.f)];
}

/* ---------- Categoría ---------- */

// Las primeras mandan aunque se hable de cena o fiesta ("boda con cena"); entre las otras, la que aparece antes.
const FUERTES = [['Boda', /(?<!aniversario de )(?<!bodas de )\bbodas?\b(?! de (?:plata|oro))|\bnos casamos\b|\bme caso\b|\bse casan?\b/], ['Bautizo', /\bbautizo\b/], ['Comunión', /\b(?:primera )?comunion\b/], ['Despedida', /\bdespedida de solter[oa]s?\b|\bdespedida\b(?! de empresa)/], ['Cumpleaños', /\bcumple(?:años)?\b|\bcumplo\b|\bcumplimos\b/], ['Conferencia', /\bconferencia\b|\bcongreso\b|\bjornadas?\b|\bponencias?\b|\bsimposio\b|\bseminario\b/]];
const OTRAS = [['Cena', /\bcenas?\b|\bcenar\b|\bcenamos\b/], ['Comida', /(?:^|[.\n]\s*|\b(?:una|la|es|nuestra|hacemos|haremos|de)\s+)(?:gran\s+)?(?:comida|almuerzo|barbacoa|paella|brunch|calçotada)\b|^\s*(?:comida|barbacoa|paella|brunch)\b|\b(?:comida|almuerzo|comer) en\b/], ['Corporativo', /\bkick-?off\b|\bteam ?building\b|\bevento (?:de empresa|corporativo)\b|\bcorporativ[oa]\b|\bpresentacion de (?:producto|marca)\b|\bconvencion\b|\breunion de (?:empresa|trabajo|equipo)\b/], ['Fiesta', /\bfiesta\b|\bparty\b|\bguateque\b|\bcelebracion\b|\bverbena\b/]];

function findType(low, tema) {
  const f = FUERTES.find(([, re]) => re.test(low));
  if (f) return f[0];
  const o = OTRAS.map(([t, re]) => [t, low.search(re)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0];
  return o ? o[0] : tema ? 'Fiesta' : /\bempresa\b|\bclientes\b/.test(low) ? 'Corporativo' : 'Otro';
}

const CABEZA = { Boda: 'bodas?', Bautizo: 'bautizo', Comunión: '(?:primera )?comunion', Despedida: 'despedida(?: de solter[oa]s?)?', Cumpleaños: 'cumple(?:años)?', Conferencia: 'conferencia|congreso|jornadas?|simposio|seminario', Cena: 'cena', Comida: 'comida|almuerzo|barbacoa|paella|brunch', Corporativo: 'kick-?off|team ?building|evento|presentacion|convencion|reunion', Fiesta: 'fiesta|celebracion|verbena|guateque|party', Otro: 'inauguracion|reunion|aniversario|jubilacion|graduacion|concierto|exposicion|presentacion|taller|quedada|encuentro|homenaje|subasta|mercadillo|torneo|excursion|gala|merienda|desayuno|picnic|baby shower|pedida de mano|evento' };

function findName(raw, low, type, tema, place) {
  let m = raw.match(/["«“]([^"»”]{3,60})["»”]/) || null;
  if (m) return cap(m[1].trim());
  if (m = low.match(/\b(?:se llama|se llamara|llamad[oa]|nombre\s*:|titulo\s*:)\s*/)) {
    const p = phrase(raw, low, m.index + m[0].length);
    if (p) return cap(p);
  }
  const gente = ['Boda', 'Bautizo', 'Comunión', 'Despedida', 'Cumpleaños'].includes(type);
  if (type === 'Boda' && (m = low.match(/\b(?:nos|se)\s+casa(?:mos|n)\b/))) {
    const antes = raw.slice(0, m.index).match(/(\p{L}+\s+y\s+\p{L}+)\s*$/u);
    if (antes && !/^(?:yo|mi|tu)\b/i.test(antes[1])) return 'Boda de ' + title(antes[1]);
  }
  // "Cena para celebrar el aniversario de mis padres" → "Aniversario de mis padres"
  if (!gente && (m = low.match(/\b(?:para celebrar|celebramos|celebrando)\s+(?:(?:el|la|los|las|mi|nuestr[oa])\s+)?/))) {
    const p = phrase(raw, low, m.index + m[0].length);
    if (p.length > 4 && !/^(?:un[ao]?|que)\b/.test(fold(p))) return cap(festivo(p));
  }
  // "Aniversario de mis padres, comida en…": manda lo que se celebra
  if (!gente && (m = low.match(/\b(?:aniversario|jubilacion|graduacion)\s+(?:de|del)\s+/)) && type !== 'Otro') {
    const p = phrase(raw, low, m.index + m[0].length);
    if (p) return cap(raw.substr(m.index, m[0].length).toLowerCase() + p);
  }
  // "una cena para mi madre, que cumple 60 años"
  if (type === 'Cumpleaños' && (m = low.match(/\b(?:para|de|a)\s+((?:mi|nuestr[oa]|su)\s+[a-zñ]+(?: [a-zñ]+)?|[a-zñ]+),?\s+(?:que|quien)\s+cumple\b/))) {
    const q = raw.substr(m.index + m[0].indexOf(m[1]), m[1].length);
    return 'Cumpleaños de ' + (/^(?:mi|su|nuestr)/i.test(q) ? q : title(q));
  }
  let cabeza = '';
  if (CABEZA[type]) {
    for (const x of low.matchAll(new RegExp(`(?:\\b(\\d{1,3})[ºo°]?\\s+)?\\b(${CABEZA[type]})\\b`, 'g'))) {
      let head = raw.slice(x.index, x.index + x[0].length).toLowerCase().replace(/\bcumple\b/, 'cumpleaños');
      if (type !== 'Cumpleaños') cabeza ||= raw.slice(x.index, x.index + x[0].length).toLowerCase();
      const at = x.index + x[0].length,
        adj = low.slice(at).match(/^\s+(familiar|benefic[oa]|solidari[oa]|corporativo|de empresa|sorpresa|navideña|anual|infantil|romantica|medieval|ibicenca|hawaiana)\b/);
      const pos = at + (adj ? adj[0].length : 0);
      if (adj) head += raw.slice(at, pos).toLowerCase();
      const de = low.slice(pos).match(/^\s+(de la |de los |de las |de |del |para (?=celebrar))/);
      let who = de ? phrase(raw, low, pos + de[0].length, gente).replace(/\s+$/, '') : '';
      if (/^(?:\d|un[ao]?s?\b|tematica|presupuesto)/.test(fold(who)) || new RegExp(`^(?:${W}\\b|${MES}\\b)`).test(fold(who))) who = '';
      if (who && who.split(/\s+/).length <= 7) return cap(head) + ' ' + de[1].trim() + ' ' + (gente ? title(who).replace(/^(Mi|Mis|Su|Sus|Tu|Nuestr[oa]s?) /, s => s.toLowerCase()) : festivo(who));
      if (adj) return cap(head);
    }
  }
  const base = ['Comida', 'Conferencia', 'Corporativo', 'Otro'].includes(type) && cabeza ? cap(cabeza) : type === 'Otro' ? 'Evento' : type === 'Corporativo' ? 'Evento de empresa' : type;
  if (tema) return base + (/^(?:Halloween|Navidad|Nochevieja|Carnaval|San Valentín)$/.test(tema) ? ' de ' : ' temática ') + tema;
  return place && place !== 'En casa' && (/\s/.test(place) || !SITIO.test(fold(place))) ? base + ' en ' + (/^(Mi|Casa de|Playa|Parque|Jardín|Oficina|Terraza)\b/.test(place) ? place[0].toLowerCase() + place.slice(1) : place) : place === 'En casa' ? base + ' en casa' : type === 'Otro' && !cabeza ? 'Nuevo evento' : base;
}
const festivo = s => s.replace(/\b(navidad|nochevieja|nochebuena|halloween|reyes|san valent[ií]n|san juan|carnaval|a[ñn]o nuevo)\b/gi, x => x.split(' ').map(cap).join(' '));

const TEMAS = ['Halloween', 'Navidad', 'Nochevieja', 'Carnaval', 'Años 20', 'Años 60', 'Años 70', 'Años 80', 'Años 90', 'Hawaiana', 'Tropical', 'Ibicenca', 'Mexicana', 'Hollywood', 'Gatsby', 'Disney', 'Harry Potter', 'Piratas', 'Princesas', 'Superhéroes', 'Safari', 'Vintage', 'Boho', 'Rústica', 'Blanco y negro', 'Neón', 'Medieval', 'Circo', 'San Valentín', 'Feria de Abril', 'Western', 'Casino', 'Star Wars'];

function findTheme(raw, low) {
  const m = low.match(/\b(?:tematica|tema|ambientad[oa])\s*(?:de la|de los|de las|del|de|en los|en|es|sera|:)?\s+/);
  if (m && !/\b(?:sin|no hay|no tiene)\s+(?:\w+\s+)?$/.test(low.slice(0, m.index))) {
    const i = m.index + m[0].length,
      años = low.slice(i).match(/^(?:los\s+)?años\s+\d{2}/),
      byn = low.slice(i).match(/^blanco y negro/);
    const p = años ? años[0].replace(/^los\s+/, '') : byn ? byn[0] : phrase(raw, low, i);
    if (p && p.length < 45 && !/^(?:todavia|aun|por|libre)/.test(fold(p))) return cap(p);
  }
  return TEMAS.find(t => new RegExp(`\\b${fold(t)}\\b`).test(low)) || '';
}

/* ---------- Lo que hace falta ---------- */

// Cada necesidad: clave, palabras que la delatan, tarea, área, días antes y proveedor.
const para = n => n ? ` para ${n} personas` : '';
const NEEDS = [
  ['lugar', /\b(?:buscar|encontrar|reservar|falta|necesit\w+)\b[^,.;\n]*\b(?:lugar|local|sitio|salon|finca|espacio|sala|restaurante|sede|auditorio)\b|\b(?:lugar|local|sitio|salon|finca|espacio|sala|restaurante|sede|auditorio)\b/, n => 'Buscar y reservar el lugar' + para(n), 'Lugar', 60],
  ['comida', /\b(?:catering|menu|picoteo|canapes|comida|almuerzo|banquete|barbacoa)\b/, n => 'Organizar la comida' + para(n), 'Proveedores', 30, 'Catering'],
  ['bebida', /\b(?:bebidas?|barra libre|cocteles|vinos?|cervezas?|refrescos)\b/, n => 'Encargar las bebidas' + para(n), 'Proveedores', 10, 'Bebidas'],
  ['mobiliario', /\b(?:mesas|sillas?|mobiliario|carpa)\b/, n => 'Conseguir mesas y sillas' + para(n), 'Logística', 21, 'Mobiliario'],
  ['flores', /\b(?:flores|florista|floristeria|ramos?|centros de mesa)\b/, () => 'Encargar las flores', 'Proveedores', 21, 'Flores'],
  ['decoracion', /\b(?:decoracion|decorar|adornos|globos|guirnaldas)\b/, () => 'Preparar la decoración', 'Logística', 10, 'Decoración'],
  ['musica', /\b(?:musica|dj|banda|playlist|grupo de musica|orquesta|concierto|cantante)\b/, () => 'Contratar la música', 'Proveedores', 30, 'Música'],
  ['foto', /\b(?:fotograf[oa]|fotografia|videografo|video|fotos)\b/, () => 'Contratar fotografía y vídeo', 'Proveedores', 45, 'Fotografía'],
  ['tarta', /\b(?:tarta|pastel)\b/, () => 'Encargar la tarta', 'Proveedores', 10, 'Tarta'],
  ['invitaciones', /\b(?:invitaciones|invitacion|save the date)\b/, () => 'Enviar las invitaciones', 'Comunicación', 21],
  ['transporte', /\b(?:transporte|autobus|autobuses|autocar|furgoneta|taxis?)\b/, n => 'Organizar el transporte' + para(n), 'Logística', 21, 'Transporte'],
  ['parking', /\b(?:parking|aparcamiento|aparcar)\b/, () => 'Resolver dónde se aparca', 'Logística', 14],
  ['hotel', /\b(?:alojamiento|habitaciones|vienen de fuera|gente de fuera|invitados de fuera)\b/, () => 'Buscar alojamiento para quienes vienen de fuera', 'Logística', 60, 'Hotel'],
  ['disfraz', /\b(?:disfraz|disfraces|disfrazad[oa]s?)\b/, () => 'Avisar a los invitados de que hay que ir disfrazado', 'Comunicación', 14],
  ['sonido', /\b(?:sonido|microfonos?|proyector|audiovisuales|streaming|pantalla|altavoces)\b/, () => 'Contratar sonido y audiovisuales', 'Proveedores', 30, 'Audiovisuales'],
  ['animacion', /\b(?:animacion|animador\w*|juegos|mago|hinchable|castillo hinchable)\b/, () => 'Preparar animación y actividades', 'Logística', 14, 'Animación'],
  ['photocall', /\bphotocall\b|\bfotomaton\b/, () => 'Montar el photocall', 'Logística', 7],
  ['regalos', /\b(?:regalos?|detalles)\b/, () => 'Preparar los regalos', 'Logística', 14],
  ['niños', /\bniñ[oa]s\b|\bpeques\b/, () => 'Pensar en el menú y el entretenimiento de los niños', 'Invitados', 14],
  ['alergias', /\b(?:alergi\w+|celiac\w+|vegetarian\w+|vegan\w+|sin gluten|intoleranc\w+)\b/, () => 'Avisar a la cocina de las alergias y menús especiales', 'Invitados', 10],
  ['lluvia', /\baire libre\b|\bjardin\b|\bplaya\b|\bterraza\b|\bexterior\b|\bparque\b/, () => 'Pensar un plan B por si llueve', 'Logística', 14],
  ['sorpresa', /\bsorpresa\b/, () => 'Pedir a los invitados que guarden el secreto', 'Comunicación', 21]
];
const needOf = f => NEEDS.filter(x => x[1].test(f)).map(x => x[0]);

const HECHO = /\bya\b.*\b(?:tenemos|tengo|hay|esta|estan|hemos|he|reservad\w*|contratad\w*|pagad\w*|hech[oa]s?|comprad\w*|enviad\w*|elegid\w*|cerrad\w*|encargad\w*|apalabrad\w*)\b|\b(?:esta|estan|tenemos|tengo|hemos|he)\s+(?:\w+\s+){0,3}(?:reservad|contratad|pagad|comprad|enviad|encargad|apalabrad)\w*|\b(?:reservad|contratad|encargad|comprad)[oa]s?\b/;
const PENDIENTE = /\b(?:no|falta|faltan|aun|todavia|sin|pendiente|por)\b/;
const EXCLUYE = /\b(?:sin|no (?:hace|hacen) falta|no (?:queremos|quiero|necesitamos|necesito|habra|hay|haremos|ponemos)|nada de)\b/;
const PIDE = /\b(?:necesitamos|necesito|necesitaremos|hace falta|hacen falta|hara falta|haran falta|hay que|tenemos que|tengo que|falta|faltan)\b\s*:?/g;
const INFINITIVO = /^(?:\w+(?:ar|er|ir)(?:l[oae]s?|nos)?)\b/;

// Separa el texto por frases y reparte las necesidades en pedidas, hechas y descartadas.
function readNeeds(low) {
  const ask = new Set(), done = new Set(), out = new Set();
  let antes = '';
  low.split(/[,.;\n]|\spero\s|\saunque\s/).forEach((c, i, all) => {
    const corta = c.trim().split(/\s+/).length <= 4;
    let st = EXCLUYE.test(c) && !/\b(?:aun|todavia)\b/.test(c) ? 'no' : HECHO.test(c) && !PENDIENTE.test(c) ? 'ya' : '';
    // "ya tenemos finca, fotógrafo y DJ": lo que sigue en la lista va con lo primero.
    if (!st && corta && antes && !/\b(?:queremos|necesit\w+|falta\w*|con|hay|habra)\b/.test(c)) st = antes;
    const cut = st === 'no' ? c.search(EXCLUYE) : -1;
    needOf(c).forEach(k => {
      const re = NEEDS.find(x => x[0] === k)[1];
      if (st === 'no' && (cut < 0 || re.test(c.slice(cut)))) k !== 'alergias' ? out.add(k) : ask.add(k);
      else if (st === 'ya') done.add(k);
      else ask.add(k);
    });
    antes = st;
  });
  return { ask, done, out };
}

// Lo que se pide con palabras propias: "hay que comprar velas", "necesitamos manteles y un proyector".
function ownTasks(raw, low) {
  const res = [];
  for (const m of low.matchAll(PIDE)) {
    const i = m.index + m[0].length;
    if (/\bno\s+$/.test(low.slice(0, m.index))) continue;
    const end = low.slice(i).search(/[.;\n]|\spero\s|\sporque\s|\bya\s+(?:tenemos|esta|hemos)/),
      txt = raw.slice(i, end < 0 ? undefined : i + end);
    let inf = '';
    txt.split(/,|\s+(?:y|e)\s+(?!media|cuarto)/).forEach(p => {
      p = p.trim().replace(/^(?:tambien|ademas|para)\s+/i, '');
      const f = fold(p);
      const w = p.split(/\s+/).length;
      if (!p || w > 9 || /^(?:que|si|se|lo|nos|es|a|el \d|somos|seremos|con|en|ya|queremos|tenemos|tematica|presupuesto)\b/.test(f) || /\d\s*(?:€|euros|personas|invitad)/.test(f)) return;
      const esInf = INFINITIVO.test(f) && !/^(?:lugar|bar|catering|taller|alquiler|mujer|hogar|pilar|altar|dinner)\b/.test(f);
      if (esInf) inf = p.split(/\s+/)[0];
      const keys = needOf(f);
      if (esInf) res.push({ t: cap(p), keys });
      else if (inf) res.push({ t: cap(inf) + ' ' + p, keys });
      else if (!keys.length && w <= 5) res.push({ t: 'Conseguir ' + p.replace(/^./, c => c.toLowerCase()), keys });
    });
  }
  return res;
}

/* ---------- Todo junto ---------- */

export function parseLocal(text) {
  let raw = String(text || '').normalize('NFC').replace(/\s*\r?\n\s*/g, '\n').replace(/[ \t\u00a0]+/g, ' ').trim();
  // Todo en mayúsculas: se lee como si fueran minúsculas
  if (raw.length > 12 && !/\p{Ll}/u.test(raw)) raw = raw.toLowerCase();
  const low = fold(raw);

  // Personas
  let guests = 0;
  const GENTE = '(?:personas|person|invitad[oa]s|asistentes|pax|comensales|participantes|amig[oa]s|adultos|mayores|familiares|compañer[oa]s|gente)';
  const sinMesas = low.replace(/\bmesas? (?:de|para) \S+( personas)?/g, s => ' '.repeat(s.length));
  let m = sinMesas.match(new RegExp(`(?:entre\\s+)?(${N})\\s*(?:-|a|o|y)\\s*(${N})\\s*${GENTE}`));
  const rango = m && num(m[2]) > num(m[1]) && num(m[1]) > 4;
  if (rango) guests = num(m[2]);
  else if (m = sinMesas.match(new RegExp(`\\b(${N})\\s*(?:\\+\\s*)?(?:o mas\\s+|y pico\\s+(?:de\\s+)?)?(${GENTE})(?![a-zñ])`))) {
    guests = num(m[1]);
  } else if (m = sinMesas.match(new RegExp(`\\b(?:una|(${N}))\\s+docenas?\\b`))) guests = 12 * (m[1] ? num(m[1]) : 1);
  else if (m = sinMesas.match(new RegExp(`\\b(?:(?:somos|seremos|seriamos|vendran|vienen|para|aforo|invitados:|personas:|asistentes:)\\s*(?:unos|unas|como|aproximadamente|mas o menos|alrededor de)?)\\s+(?!un[ao]?\\b)(${N})(?!\\s*(?:€|eur|de\\s+${MES}|dias?|horas?|semanas?|mes|noches?|años|mesas|h\\b|[:/]))`))) guests = num(m[1]);
  // Los niños se suman si se cuentan aparte: "20 adultos y 5 niños".
  if (!rango && (m = low.match(new RegExp(`\\b(${N})\\s+(?:niñ[oa]s|peques)\\b`)))) {
    if (!guests || /\b(?:adultos|mayores)\b/.test(low)) guests += num(m[1]);
  }

  // Presupuesto por persona y total
  let budgetPerPerson = 0,
    budget = 0;
  const EUR = '\\s*(?:€|euros?\\b|eur\\b)',
    PER = '\\s*(?:de presupuesto\\s*)?(?:por|\\/|cada|la)\\s*(?:persona|cabeza|invitad[oa]|asistente|pax|comensal|cubierto|niñ[oa]|uno|una)\\b';
  if (m = low.match(new RegExp(`(${N})(?:${EUR})?${PER}`))) budgetPerPerson = num(m[1]);
  const K = '(\\s+mil\\b)?',
    euros = low.replace(/(\d+(?:[.,]\d+)?)\s?k\b/g, (_, n) => num(n) * 1000 + ' €');
  for (const x of euros.matchAll(new RegExp(`\\bpresupuesto(?:\\s+(?:total|maximo|de|es|son|ronda|aproximado|unos|hasta))*\\s*:?\\s*(?:de\\s+)?(${N})${K}|(${N})${K}${EUR}`, 'g'))) {
    const v = num(x[1] || x[3]) * (x[2] || x[4] ? 1000 : 1),
      tras = euros.slice(x.index + x[0].length),
      pre = euros.slice(Math.max(0, x.index - 45), x.index).split(/[,.;\n]/).pop();
    if (new RegExp('^(?:' + EUR + ')?' + PER).test(tras)) continue;
    // Un importe suelto es el presupuesto salvo que sea lo que cuesta algo o una señal.
    if (!x[1] && /\b(?:cuesta\w*|vale|señal|pagad\w*|pagamos|fianza|entrada|cobra\w*|deposito|sale por)\b/.test(pre)) continue;
    budget = v;
    break;
  }

  const [date, visto] = findDate(low);
  const dateNote = visto ? raw.substr(low.indexOf(visto), visto.length) : '';
  const tema = findTheme(raw, low);
  const type = findType(low, tema);
  const [place, otros, sitios = []] = findPlace(raw, low);
  const times = findTimes(low, type);
  const start = times.find(x => !x.fin);
  const hora = start ? start.h : '';
  // Las horas de después de medianoche no entran en el cronograma: se ordena por hora y quedarían las primeras.
  const horas = times.filter((x, i) => x.h >= hora && times.findIndex(y => y.h === x.h) === i).map(x => [x.h, x.t]).sort((a, b) => a[0] < b[0] ? -1 : 1);

  // Tareas: las predeterminadas de la categoría, más lo que se pide, con lo hecho marcado y sin lo descartado
  // (sin contar los nombres de los sitios: "La Terraza" no es una terraza)
  const { ask, done, out } = readNeeds(sitios.reduce((t, f) => t.split(f).join(' '), low));
  if (/^(?:parque|playa|jardin|terraza|campo|piscina|patio|azotea)/.test(fold(place))) ask.add('lluvia');
  const T = TPL[type],
    fp = fold(place),
    enCasa = /^(?:en casa|mi casa|casa de|nuestra casa|su casa)|^(?:jardin|patio|terraza|azotea|garaje)$/.test(fp),
    sirven = /\b(?:restaurante|parador|bar|hotel|asador|taberna|meson|sidreria|cafeteria|gastrobar)\b/.test(fp);
  // ¿El sitio ya está cerrado? "tenemos reservado el restaurante Botín" o "en Casa Lago, ya está reservado"
  const trozos = low.split(/[,.;\n]/),
    k = place ? trozos.findIndex(c => c.includes(sitios[0]) || c.includes(fp)) : -1,
    hecho = c => HECHO.test(c || '') && !PENDIENTE.test(c);
  const sitioYa = done.has('lugar') || k >= 0 && (hecho(trozos[k]) || /^\s*(?:que\s+)?ya\s+(?:esta|lo|la)\b/.test(trozos[k + 1] || '') && hecho(trozos[k + 1]));
  let tasks = T.t.map(([t, area, daysBefore]) => ({ t, area, daysBefore, keys: area === 'Lugar' && !/iglesia/.test(t) ? ['lugar'] : needOf(fold(t)).filter(k => k !== 'lugar') }));
  const ciudad = CIUDAD.test(fp) && !/,/.test(place),
    iglesia = /^(?:iglesia|ermita|catedral)/.test(fp),
    sitio = iglesia ? otros.find(x => SITIO.test(fold(x))) : place;
  if (sitio && !sitioYa) tasks.forEach(x => {
    if (x.keys[0] !== 'lugar') return;
    if (enCasa) Object.assign(x, { t: 'Preparar la casa para recibir a todos', area: 'Logística', daysBefore: 2 });
    else x.t = ciudad ? x.t + ' en ' + sitio : /^(?:parque|playa|plaza|calle|c\/|campo)/.test(fold(sitio)) && !/\d/.test(sitio) ? 'Preguntar si hace falta permiso: ' + sitio : !/\s/.test(sitio) && SITIO.test(fold(sitio)) ? 'Confirmar que podemos usar el sitio: ' + sitio.toLowerCase() : 'Confirmar la reserva: ' + sitio;
  });
  if (guests && guests <= 2) tasks = tasks.filter(x => x.area !== 'Invitados' && x.area !== 'Comunicación');
  if (tema) tasks = tasks.filter(x => x.keys.join() !== 'decoracion');
  tasks = tasks.filter(x => !x.keys.length || !x.keys.every(k => out.has(k)));
  const has = k => tasks.some(x => x.keys.includes(k));

  ownTasks(raw, low).forEach(({ t, keys }) => {
    const need = NEEDS.find(x => x[0] === keys[0]);
    if (keys.includes('lugar') && place) return;
    // Lo escrito por la persona sustituye a la tarea general que dice lo mismo.
    tasks = tasks.filter(x => !(keys.length && x.keys.length && x.keys.every(k => keys.includes(k))));
    tasks.push({ t, area: need ? need[3] : 'Logística', daysBefore: need ? need[4] : 7, keys });
  });
  if (tema) tasks.push({ t: `Preparar la decoración: ${tema}`, area: 'Logística', daysBefore: 14, keys: ['decoracion'] });
  NEEDS.forEach(([k, , t, area, daysBefore]) => {
    if ((ask.has(k) || done.has(k)) && !out.has(k) && !has(k) && !(k === 'lugar' && place) && !(k === 'lluvia' && /\bcarpa\b/.test(low))) tasks.push({ t: t(guests), area, daysBefore, keys: [k] });
  });
  if ((budget || budgetPerPerson) && !tasks.some(x => x.area === 'Presupuesto')) tasks.push({ t: 'Repasar gastos y pagos pendientes', area: 'Presupuesto', daysBefore: 3, keys: [] });
  if (sitioYa) done.add('lugar');
  done.forEach(k => {
    const x = tasks.find(x => x.keys.includes(k));
    if (x) x.done = 1;
  });

  const vendors = [...T.v];
  NEEDS.forEach(([k, , , , , v]) => v && ask.has(k) && vendors.push(v));
  const fuera = new Set(NEEDS.filter(([k]) => out.has(k) || done.has(k)).map(x => x[5]));
  // En una cena o comida, el catering solo se vigila si se nombra
  if (sirven || enCasa || (type === 'Cena' || type === 'Comida') && !/\bcatering\b/.test(low)) fuera.add('Catering');

  return {
    name: findName(raw, low, type, tema, place).slice(0, 80),
    type, date, dateNote, hora, horas, place, guests, budgetPerPerson, budget, tema,
    tasks: tasks.sort((a, b) => b.daysBefore - a.daysBefore).map(({ keys, ...x }) => x),
    vendors: vendors.filter(v => !fuera.has(v))
  };
}
