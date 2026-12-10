// Lectura de hojas de cálculo para importar invitados: Excel (.xlsx) y CSV.
// El .xlsx es un zip con XML dentro; se lee con JSZip (ya incluido en la app), sin librerías nuevas.
// Devuelve las filas de la primera hoja como listas de textos.
import JSZip from 'jszip';

const colIndex = ref => {
  const m = /^([A-Z]+)/.exec(ref || '');
  if (!m) return -1;
  let n = 0;
  for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
};

const xml = t => new DOMParser().parseFromString(t, 'application/xml');
const tags = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const textOf = node => tags(node, 't').map(t => t.textContent).join('');

// Los números grandes (teléfonos) a veces vienen como 6.12345678E8: se pasan a cifras normales.
function numText(v) {
  if (!/^-?\d+(\.\d+)?(E[+-]?\d+)?$/i.test(v)) return v;
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return Number.isInteger(n) ? String(n) : String(+n.toFixed(10));
}

async function readXlsx(buf) {
  const zip = await JSZip.loadAsync(buf);
  const file = p => zip.file(p.replace(/^\//, ''));
  // Primera hoja según el libro (si no, sheet1.xml).
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = file('xl/workbook.xml'), rels = file('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = tags(xml(await wb.async('string')), 'sheet')[0];
    const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rel = rid && tags(xml(await rels.async('string')), 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) {
      const t = rel.getAttribute('Target');
      sheetPath = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    }
  }
  const sheet = file(sheetPath);
  if (!sheet) throw new Error('No se encuentra ninguna hoja en el archivo.');
  const ssFile = file('xl/sharedStrings.xml');
  const shared = ssFile ? tags(xml(await ssFile.async('string')), 'si').map(textOf) : [];
  const rows = [];
  tags(xml(await sheet.async('string')), 'row').forEach(row => {
    const out = [];
    tags(row, 'c').forEach((c, k) => {
      const i = colIndex(c.getAttribute('r'));
      const type = c.getAttribute('t');
      const v = tags(c, 'v')[0];
      let val = '';
      if (type === 's') val = shared[+(v && v.textContent)] || '';
      else if (type === 'inlineStr') val = textOf(c);
      else if (v) val = type === 'str' || type === 'b' ? v.textContent : numText(v.textContent);
      out[i >= 0 ? i : k] = String(val).trim();
    });
    rows.push(Array.from(out, x => x || ''));
  });
  return rows;
}

// CSV: separador , ; o tabulador (Excel en español usa ;). Respeta comillas y saltos de línea dentro de ellas.
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].map(c => [c, firstLine.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

// Excel en Windows guarda a veces el CSV sin UTF-8: si salen caracteres raros, se lee como Windows-1252.
function decodeCsv(buf) {
  const utf = new TextDecoder('utf-8').decode(buf);
  return utf.includes('�') ? new TextDecoder('windows-1252').decode(buf) : utf;
}

export async function readSheet(file) {
  const name = (file.name || '').toLowerCase();
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 4));
  let rows;
  if (head[0] === 0x50 && head[1] === 0x4b) rows = await readXlsx(buf);
  else if (head[0] === 0xd0 && head[1] === 0xcf) throw new Error('Este Excel es de un formato antiguo (.xls). Ábrelo y guárdalo como .xlsx o como CSV, y vuelve a importarlo.');
  else if (/\.(xlsx|xlsm|numbers|ods)$/.test(name)) throw new Error('No se puede leer este archivo. Guárdalo como .xlsx o como CSV y vuelve a importarlo.');
  else rows = parseCsv(decodeCsv(buf));
  // Fuera filas vacías.
  return rows.filter(r => r.some(c => c));
}
