// Importar invitados desde un Excel (.xlsx) o un CSV a la lista de un evento.
// Se eligen qué columnas son nombre, apellidos, teléfono, email y menú; se ve un resumen antes de importar
// y nadie se repite: si ya está en la lista (mismo email, teléfono o nombre y apellidos), se completan sus datos.
import { EVENTS } from '../data/seed.js';
import { PL, findGuest, normName } from '../lib/domain.js';
import { esc } from '../lib/format.js';
import { readSheet } from '../lib/hojas.js';
import { save } from '../services/persistence.js';
import { S } from '../state/store.js';
import { toast } from '../app/gestures.js';

const FIELDS = [
  ['n', 'Nombre', /^(nombre|name|first ?name|nombre completo|nombre y apellidos?|invitad[oa]s?|asistentes?|full ?name)$/],
  ['a', 'Apellidos', /^(apellidos?|surnames?|last ?name|primer apellido)$/],
  ['tel', 'Teléfono', /^(telefono|tel|tlf|telf|movil|celular|phone|mobile|whatsapp|numero|n telefono|telefono movil)$/],
  ['mail', 'Email', /^(e ?mail|correo|correo electronico|mail|email address)$/],
  ['menu', 'Menú o alergias', /^(menu|alergias?|intolerancias?|dieta|alergias e intolerancias|observaciones menu|menu o alergias|menu y notas)$/]
];

let dlg, ev = -1, file = '', rows = [], head = true, map = {}, rerender = () => {};

const colName = i => {
  let s = '';
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};

function guessMap() {
  const first = rows[0] || [];
  const m = {};
  first.forEach((c, i) => {
    const k = normName(c);
    const f = FIELDS.find(([key, , re]) => re.test(k) && m[key] == null);
    if (f) m[f[0]] = i;
  });
  head = Object.keys(m).length > 0;
  if (!head) {
    // Sin títulos: se adivina por el contenido de la primera fila.
    first.forEach((c, i) => {
      if (m.mail == null && /@/.test(c)) m.mail = i;
      else if (m.tel == null && /^[+\d][\d\s().-]{5,}$/.test(c)) m.tel = i;
    });
    const free = first.map((c, i) => i).filter(i => !Object.values(m).includes(i) && first[i]);
    if (free[0] != null) m.n = free[0];
    if (free[1] != null) m.a = free[1];
  }
  map = m;
}

function records() {
  const body = head ? rows.slice(1) : rows;
  return body.map(r => {
    const g = {};
    FIELDS.forEach(([k]) => g[k] = map[k] != null ? String(r[map[k]] || '').trim() : '');
    return g;
  });
}

// Qué pasará con cada fila, sin tocar todavía la lista.
function plan() {
  const E = EVENTS[ev];
  const added = [], merged = new Set(), out = [];
  let empty = 0, dupFile = 0, over = 0;
  const room = Math.max(0, PL().guests - E.gl.length);
  records().forEach(r => {
    if (!r.n && !r.a) {
      empty++;
      return;
    }
    const old = findGuest(E.gl, r);
    if (old) {
      merged.add(old);
      out.push({ r, st: 'old', g: old });
      return;
    }
    const twin = findGuest(added, r);
    if (twin) {
      dupFile++;
      out.push({ r, st: 'dup', g: twin });
      return;
    }
    if (added.length >= room) {
      over++;
      out.push({ r, st: 'over' });
      return;
    }
    added.push({ ...r });
    out.push({ r, st: 'new' });
  });
  return { added, merged, out, empty, dupFile, over, room };
}

const sel = (k, label) => {
  const first = rows[0] || [];
  const width = Math.max(...rows.slice(0, 50).map(r => r.length), 0);
  const opts = Array.from({ length: width }, (_, i) => {
    const sample = first[i];
    return `<option value="${i}"${map[k] === i ? ' selected' : ''}>Columna ${colName(i)}${sample ? ' · ' + esc(sample.slice(0, 30)) : ''}</option>`;
  }).join('');
  return `<label for="gi_${k}">${label}</label><select id="gi_${k}" data-gimap="${k}"><option value="">No importar</option>${opts}</select>`;
};

const tagOf = st => ({ new: '<span class="tag ok">Nuevo</span>', old: '<span class="tag">Ya está en la lista</span>', dup: '<span class="tag">Repetido en el archivo</span>', over: '<span class="tag late">Fuera del plan</span>' })[st];

function paint() {
  const P = plan();
  const n = P.added.length, m = P.merged.size;
  const lines = [];
  lines.push(`<b>${n}</b> ${n === 1 ? 'invitado nuevo' : 'invitados nuevos'}`);
  if (m) lines.push(`<b>${m}</b> ${m === 1 ? 'ya estaba' : 'ya estaban'} en la lista: no se repite${m === 1 ? '' : 'n'}, solo se completan los datos que falten`);
  if (P.dupFile) lines.push(`<b>${P.dupFile}</b> ${P.dupFile === 1 ? 'fila repetida' : 'filas repetidas'} en el archivo: se juntan en una`);
  if (P.empty) lines.push(`<b>${P.empty}</b> ${P.empty === 1 ? 'fila sin nombre se omite' : 'filas sin nombre se omiten'}`);
  if (P.over) lines.push(`<b>${P.over}</b> no caben en tu plan ${esc(PL().n)} (hasta ${PL().guests} invitados por evento)`);
  const prev = P.out.slice(0, 6).map(({ r, st }) => `<div class="gi-row"><div><b>${esc(r.n)} ${esc(r.a)}</b><small>${[r.tel, r.mail, r.menu].filter(Boolean).map(esc).join(' · ') || 'Sin contacto'}</small></div>${tagOf(st)}</div>`).join('');
  dlg.innerHTML = `<h2>Importar invitados</h2><p class="meta gi-sub">${esc(file)} · ${(head ? rows.length - 1 : rows.length)} filas</p>
  <label class="gi-chk"><input type="checkbox" id="gi_head"${head ? ' checked' : ''}> La primera fila tiene los títulos de las columnas</label>
  <div class="gi-map">${FIELDS.map(([k, l]) => `<div>${sel(k, l)}</div>`).join('')}</div>
  <ul class="gi-sum">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
  ${prev ? `<h3 class="gi-h">Primeras filas</h3><div class="gi-prev">${prev}</div>` : ''}
  ${map.n == null && map.a == null ? '<p class="brief-err">Elige al menos la columna del nombre.</p>' : ''}
  <div class="add" style="align-items:center"><button class="btn" type="button" id="giOk"${!n && !m ? ' disabled' : ''}>${n ? 'Importar ' + n + (n === 1 ? ' invitado' : ' invitados') : m ? 'Completar datos' : 'Importar'}</button><button class="btn ghost" type="button" id="giCancel">Cancelar</button></div>`;
}

function apply() {
  const E = EVENTS[ev];
  const before = JSON.stringify(E.gl);
  const P = plan();
  // Los que ya estaban: solo se rellenan los huecos, nunca se pisa lo que había ni su respuesta.
  P.out.forEach(({ r, st, g }) => {
    if (st !== 'old' && st !== 'dup') return;
    ['a', 'tel', 'mail', 'menu'].forEach(k => {
      if (!g[k] && r[k]) g[k] = r[k];
    });
  });
  P.added.forEach(r => E.gl.push({ n: r.n || r.a, a: r.n ? r.a : '', tel: r.tel, mail: r.mail, rsvp: 'Pendiente', menu: r.menu, vino: 0 }));
  save();
  dlg.close();
  rerender();
  const n = P.added.length, m = P.merged.size;
  toast(n ? `${n} ${n === 1 ? 'invitado importado' : 'invitados importados'}${m ? ' · ' + m + (m === 1 ? ' ya estaba' : ' ya estaban') : ''}` : `Datos completados en ${m} ${m === 1 ? 'invitado' : 'invitados'}`, () => {
    E.gl = JSON.parse(before);
    save();
    rerender();
  });
}

export async function openImport(eventIndex, f, render) {
  rerender = render;
  ev = eventIndex;
  file = f.name || 'Archivo';
  try {
    rows = await readSheet(f);
  } catch (err) {
    toast(err && err.message && !/zip|central|end of data/i.test(err.message) ? err.message : 'No se ha podido leer el archivo. Guárdalo como .xlsx o CSV y vuelve a intentarlo.');
    return;
  }
  if (!rows.length) {
    toast('El archivo está vacío.');
    return;
  }
  guessMap();
  paint();
  try {
    dlg.showModal();
  } catch {
    dlg.setAttribute('open', '');
  }
}

export function init() {
  dlg = document.getElementById('gidlg');
  dlg.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'gi_head') head = t.checked;
    if (t.dataset.gimap) {
      const k = t.dataset.gimap;
      if (t.value === '') delete map[k];
      else {
        // Una columna solo puede ser una cosa.
        Object.keys(map).forEach(x => { if (map[x] === +t.value) delete map[x]; });
        map[k] = +t.value;
      }
    }
    paint();
  });
  dlg.addEventListener('click', e => {
    if (e.target.id === 'giCancel') dlg.close();
    if (e.target.id === 'giOk') apply();
  });
}
