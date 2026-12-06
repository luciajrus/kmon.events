// Diálogo de compartir y exportar documentos (descarga, .zip, .csv, email, WhatsApp).
import JSZip from 'jszip';
import { EVENTS } from '../data/seed.js';
import { fmt, slugify } from '../lib/format.js';
import { S } from '../state/store.js';

export const sdlg = document.getElementById('sdlg');

export const DL = {
  save: async ({
    filename,
    data
  }) => {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
};

export const blobOf = async f => {
  if (!f.data) return null;
  return (await fetch(f.data)).blob();
};

export const docText = (e, list) => `Documentación de ${e.name}:\n` + list.map(f => `- ${f.name} (${f.cat}${f.amount ? ', ' + fmt(+f.amount) : ''})`).join('\n');

export function openShare(k) {
  const e = EVENTS[S.cur];
  S.shareSel = k;
  const all = k === 'all',
    f = all ? null : e.docs[+k];
  document.getElementById('sTitle').textContent = all ? 'Compartir todos los documentos' : f.name;
  document.getElementById('sSub').textContent = all ? e.docs.length + ' documentos de ' + e.name : f.cat + (f.amount ? ' · ' + fmt(+f.amount) : '');
  const list = all ? e.docs : [f],
    txt = docText(e, list);
  const opt = (act, ic, t, sub) => `<button class="sopt" data-sact="${act}"><span class="sic">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  document.getElementById('sOpts').innerHTML = (all ? opt('zip', 'ZIP', 'Descargar todo', 'Un .zip con todos los archivos') + opt('csv', 'CSV', 'Descargar listado', 'Tabla con nombre, tipo, fecha e importe') : opt('file', '↓', 'Descargar archivo', f.data ? 'Guárdalo en tu dispositivo' : 'Documento de ejemplo, sin archivo')) + `<a class="sopt" href="mailto:?subject=${encodeURIComponent((all ? 'Documentación' : f.name) + ' · ' + e.name)}&body=${encodeURIComponent(txt)}"><span class="sic">@</span><span><b>Enviar por email</b><small>Abre tu correo con el listado; adjunta el archivo que descargues</small></span></a>` + `<a class="sopt" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener"><span class="sic">W</span><span><b>Enviar por WhatsApp</b><small>Manda el resumen; luego adjunta el archivo</small></span></a>`;
  document.getElementById('sMsg').textContent = '';
  try {
    sdlg.showModal();
  } catch (x) {
    sdlg.setAttribute('open', '');
  }
}

export async function shareAct(act, btn) {
  const e = EVENTS[S.cur],
    m = document.getElementById('sMsg');
  if (!DL) {
    m.textContent = 'Descargar no está disponible en esta vista. Ábrela en el navegador.';
    return;
  }
  try {
    if (act === 'file') {
      const f = e.docs[+S.shareSel],
        bl = await blobOf(f);
      if (!bl) {
        m.textContent = 'Es un documento de ejemplo: sube uno real para descargarlo.';
        return;
      }
      await DL.save({
        filename: f.name,
        data: bl
      });
    }
    if (act === 'csv') {
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = '﻿Nombre;Tipo;Fecha;Importe\n' + e.docs.map(f => [f.name, f.cat, f.date, f.amount || ''].map(q).join(';')).join('\n');
      await DL.save({
        filename: slugify(e.name) + '-documentos.csv',
        data: new Blob([csv], {
          type: 'text/csv'
        })
      });
    }
    if (act === 'zip') {
      if (!JSZip) {
        m.textContent = 'No se pudo preparar el .zip.';
        return;
      }
      const z = new JSZip();
      let n = 0;
      for (const f of e.docs) {
        const bl = await blobOf(f);
        if (bl) {
          z.file(f.name, bl);
          n++;
        }
      }
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      z.file('listado.csv', '﻿Nombre;Tipo;Fecha;Importe\n' + e.docs.map(f => [f.name, f.cat, f.date, f.amount || ''].map(q).join(';')).join('\n'));
      await DL.save({
        filename: slugify(e.name) + '-documentos.zip',
        data: await z.generateAsync({
          type: 'blob'
        })
      });
      if (!n) {
        m.textContent = 'Solo había documentos de ejemplo: el .zip lleva el listado.';
        return;
      }
    }
    m.textContent = 'Listo.';
  } catch (x) {
    m.textContent = x && x.code === 'declined' ? 'Descarga cancelada.' : 'No se pudo descargar (' + (x && x.code || 'error') + ').';
  }
}

export function init() {
  document.getElementById('sClose').onclick = () => sdlg.close();
}
