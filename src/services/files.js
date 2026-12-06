// Subida de archivos: lectura, reducción de imágenes y zona de arrastrar y soltar.
import { render } from '../app/router.js';
import { TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { iso } from '../lib/format.js';
import { save } from './persistence.js';
import { S } from '../state/store.js';

export // --------- archivos ---------
const readURL = f => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = ko;
  r.readAsDataURL(f);
});

export async function shrink(f) {
  const url = await readURL(f);
  if (f.type === 'image/svg+xml' || f.type === 'image/gif') return url;
  return new Promise(ok => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1100 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', .8));
    };
    im.onerror = () => ok(url);
    im.src = url;
  });
}

export async function addFiles(kind, files) {
  const e = EVENTS[S.cur];
  for (const f of files) {
    const img = f.type.startsWith('image/');
    let data = null;
    try {
      data = img ? await shrink(f) : f.size < 2.5e6 ? await readURL(f) : null;
    } catch (x) {}
    if (kind === 'insp') e.insp.push({
      name: f.name,
      kind: img ? 'img' : 'pdf',
      data
    });else e.docs.push({
      name: f.name,
      cat: /factura/i.test(f.name) ? 'Factura' : /contrato/i.test(f.name) ? 'Contrato' : /presupuesto/i.test(f.name) ? 'Presupuesto' : 'Otro',
      size: f.size,
      date: iso(TODAY),
      data,
      type: f.type
    });
  }
  save();
  render();
}

export function init() {
  document.addEventListener('dragover', ev => {
    const z = ev.target.closest('[data-drop]');
    if (z) {
      ev.preventDefault();
      z.classList.add('over');
    }
  });
  document.addEventListener('dragleave', ev => {
    const z = ev.target.closest('[data-drop]');
    if (z) z.classList.remove('over');
  });
  document.addEventListener('drop', ev => {
    const z = ev.target.closest('[data-drop]');
    if (z) {
      ev.preventDefault();
      addFiles(z.dataset.drop, [...ev.dataTransfer.files]);
    }
  });
}
