// Exportar la lista de invitados de un evento: PDF (a través de imprimir) o Excel (.xlsx).
// El .xlsx se genera con JSZip (ya incluido en la app). Sus columnas se pueden volver a importar.
import JSZip from 'jszip';
import { EVENTS } from '../data/seed.js';
import { cenaDe, cenan } from '../lib/domain.js';
import { d, esc } from '../lib/format.js';
import { S } from '../state/store.js';

const gdlg = () => document.getElementById('gxdlg');
const RSVP = { 'Sí': 'Asiste', No: 'No asiste', Pendiente: 'No contesta' };
const HEAD = ['Nombre', 'Apellidos', 'Teléfono', 'Email', 'Asistencia', 'Acompañantes', 'Menú o alergias', 'Nota', 'Ha llegado'];

const sorted = e => e.gl.slice().sort((a, b) => (a.a || a.n || '').localeCompare(b.a || b.n || '', 'es') || (a.n || '').localeCompare(b.n || '', 'es'));
const rowOf = g => [g.n || '', g.a || '', g.tel || '', g.mail || '', RSVP[g.rsvp] || 'No contesta', g.rsvp !== 'No' && +g.plus ? +g.plus : '', g.menu || '', g.note || '', g.vino ? 'Sí' : ''];
// Con cena en el evento se añade su columna al final.
const headOf = e => e.cena ? [...HEAD, 'Se queda a cenar'] : HEAD;
const cellsOf = (e, g) => e.cena ? [...rowOf(g), g.rsvp === 'No' ? '' : cenaDe(g) ? 'Sí' : 'No'] : rowOf(g);
const fileName = (e, ext) => ('Invitados - ' + e.name).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.' + ext;

// ---------- Excel ----------
const xmlEsc = t => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const col = i => String.fromCharCode(65 + i);

export async function xlsxBlob(e) {
  const head = headOf(e);
  const rows = [head, ...sorted(e).map(g => cellsOf(e, g))];
  const widths = [16, 22, 16, 28, 13, 13, 28, 30, 11, ...(e.cena ? [17] : [])];
  const cell = (v, r, c) => {
    const ref = col(c) + (r + 1), s = r === 0 ? ' s="1"' : '';
    if (typeof v === 'number') return `<c r="${ref}"${s}><v>${v}</v></c>`;
    return v === '' ? '' : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  };
  const last = col(head.length - 1) + rows.length;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Invitados" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Invitados!$A$1:$' + col(head.length - 1) + '$' + rows.length + '</definedName></definedNames></workbook>');
  z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF49352D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  z.file('xl/worksheets/sheet1.xml', sheet);
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

// ---------- PDF ----------
export function guestListHTML(e) {
  const list = sorted(e);
  const c = k => e.gl.filter(p => p.rsvp === k).length;
  const plusN = e.gl.reduce((n, p) => n + (p.rsvp === 'Sí' ? +p.plus || 0 : 0), 0);
  const C = cenan(e);
  const today = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const when = d(e.date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const kpi = (b, s) => `<div><b>${b}</b><span>${s}</span></div>`;
  return `<header><div class="ps-brand">K·mon <i>events</i></div><small>Lista de invitados · ${esc(today)}</small></header>
 <h1>${esc(e.name)}</h1>
 <p class="ps-meta">${esc(when)} · ${esc(e.place || 'Lugar sin definir')}</p>
 <div class="ps-kpis${e.cena ? ' k5' : ''}">${kpi(e.gl.length, 'invitados en la lista')}${kpi(c('Sí') + plusN, (c('Sí') + plusN === 1 ? 'persona asiste' : 'personas asisten') + '<br>' + c('Sí') + ' invitados + ' + plusN + ' acompañantes')}${e.cena ? kpi(C.t, (C.t === 1 ? 'se queda a cenar' : 'se quedan a cenar') + '<br>' + C.g + ' invitados + ' + C.a + ' acompañantes') : ''}${kpi(c('No'), 'no asisten')}${kpi(c('Pendiente'), 'no contestan')}</div>
 <section><table class="ps-guests"><thead><tr><th>Invitado</th><th>Contacto</th><th>Asistencia</th><th>Menú y notas</th></tr></thead><tbody>${list.map(g => `<tr><td><b>${esc(g.a ? g.a + ', ' + g.n : g.n)}</b></td><td>${[g.tel, g.mail].filter(Boolean).map(esc).join('<br>') || '—'}</td><td class="ps-rs ${g.rsvp === 'Sí' ? 'si' : g.rsvp === 'No' ? 'no' : ''}">${RSVP[g.rsvp] || 'No contesta'}${g.rsvp !== 'No' && +g.plus ? ' · +' + +g.plus : ''}${e.cena && g.rsvp !== 'No' ? `<br><small>${cenaDe(g) ? 'Cena' : 'No cena'}</small>` : ''}</td><td>${[g.menu, g.note && '"' + g.note + '"'].filter(Boolean).map(esc).join('<br>') || ''}</td></tr>`).join('') || '<tr><td colspan="4">Todavía no hay invitados.</td></tr>'}</tbody></table></section>`;
}

function printList(e) {
  const box = document.getElementById('printSum'),
    old = document.title;
  box.innerHTML = guestListHTML(e);
  document.body.classList.add('printing');
  document.title = 'Invitados · ' + e.name;
  const done = () => {
    document.body.classList.remove('printing');
    document.title = old;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => {
    window.print();
    setTimeout(() => document.body.classList.contains('printing') && !matchMedia('print').matches && done(), 1500);
  }, 60);
}

export function openGuestExport() {
  const e = EVENTS[S.cur];
  document.getElementById('gxSub').textContent = e.name + ' · ' + e.gl.length + (e.gl.length === 1 ? ' invitado' : ' invitados');
  const opt = (act, ic, t, sub) => `<button class="sopt" type="button" data-gxact="${act}"><span class="sic">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  document.getElementById('gxOpts').innerHTML = opt('pdf', 'PDF', 'Guardar como PDF o imprimir', 'En la ventana que se abre, elige «Guardar como PDF»') +
    opt('xlsx', 'XLS', 'Descargar Excel', 'Con nombre, contacto, asistencia, menú y notas');
  document.getElementById('gxMsg').textContent = '';
  try {
    gdlg().showModal();
  } catch {
    gdlg().setAttribute('open', '');
  }
}

export function init() {
  document.getElementById('gxClose').onclick = () => gdlg().close();
  document.getElementById('gxOpts').addEventListener('click', async ev => {
    const b = ev.target.closest('[data-gxact]');
    if (!b) return;
    const e = EVENTS[S.cur], m = document.getElementById('gxMsg');
    if (b.dataset.gxact === 'pdf') {
      gdlg().close();
      printList(e);
    }
    if (b.dataset.gxact === 'xlsx') {
      try {
        download(await xlsxBlob(e), fileName(e, 'xlsx'));
        m.textContent = 'Excel descargado.';
      } catch {
        m.textContent = 'No se ha podido crear el Excel en este navegador.';
      }
    }
  });
}
