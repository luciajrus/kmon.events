// Editor de la foto de portada de la invitación: elegir cómo se ve en el mensaje (grande o pequeña),
// ampliar o reducir y arrastrar para encuadrar. Guarda la foto ya recortada (e.invImg), que es la que ven
// el invitado y WhatsApp, y la original reducida (e.invImgSrc) para poder volver a editarla.
import { EVENTS } from '../data/seed.js';
import { save } from '../services/persistence.js';

export const FORMATS = {
  grande: { a: 1200 / 630, w: 1200, h: 630, n: 'Grande', s: 'Ocupa todo el ancho, encima del texto' },
  peque: { a: 1, w: 600, h: 600, n: 'Pequeña', s: 'Cuadrada, al lado del título' }
};

let dlg, cv, img, st, onDone;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Zona de la foto original que entra en el encuadre.
function region() {
  const W = img.naturalWidth,
    H = img.naturalHeight,
    A = FORMATS[st.fmt].a;
  const rw0 = Math.min(W, H * A),
    rw = rw0 / st.z,
    rh = rw / A;
  const sx = clamp(st.cx * W - rw / 2, 0, W - rw),
    sy = clamp(st.cy * H - rh / 2, 0, H - rh);
  st.cx = (sx + rw / 2) / W;
  st.cy = (sy + rh / 2) / H;
  return [sx, sy, rw, rh];
}

function draw() {
  const F = FORMATS[st.fmt],
    box = (cv.parentElement.clientWidth || 380) - 20,
    w = st.fmt === 'peque' ? Math.min(box, 260) : box,
    h = Math.round(w / F.a),
    k = window.devicePixelRatio || 1;
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  cv.width = Math.round(w * k);
  cv.height = Math.round(h * k);
  const [sx, sy, sw, sh] = region();
  cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  dlg.querySelectorAll('[data-phfmt]').forEach(b => b.classList.toggle('on', b.dataset.phfmt === st.fmt));
  document.getElementById('phZoom').value = st.z;
}

function output() {
  const F = FORMATS[st.fmt];
  const [sx, sy, sw, sh] = region();
  const k = Math.min(1, Math.max(300, sw) / F.w); // sin agrandar de más las fotos pequeñas
  const c = document.createElement('canvas');
  c.width = Math.round(F.w * k);
  c.height = Math.round(F.h * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .82);
}

export function openPhotoEditor(ei, src, done) {
  const e = EVENTS[ei];
  onDone = done;
  st = Object.assign({ fmt: e.invFmt || 'grande', z: 1, cx: .5, cy: .5 }, src ? {} : e.invCrop || {}, { ei, src: src || e.invImgSrc || e.invImg });
  if (src) st.fmt = e.invFmt || 'grande';
  img = new Image();
  img.onload = () => {
    try {
      dlg.showModal();
    } catch (x) {
      dlg.setAttribute('open', '');
    }
    draw();
  };
  img.src = st.src;
}

export function init() {
  dlg = document.createElement('dialog');
  dlg.id = 'phdlg';
  dlg.className = 'phdlg';
  dlg.innerHTML = `<h2>Editar foto</h2><p class="meta" style="margin-top:-6px">Así se verá en el mensaje y arriba de la invitación.</p>
  <label>Cómo se ve en el mensaje</label><div class="phfmts">${Object.entries(FORMATS).map(([k, f]) => `<button type="button" data-phfmt="${k}"><i class="phic ${k}"></i><span><b>${f.n}</b><small>${f.s}</small></span></button>`).join('')}</div>
  <div class="phframe"><canvas id="phCv" aria-label="Encuadre de la foto"></canvas></div>
  <p class="meta phhint">Arrastra la foto para encuadrarla.</p>
  <label for="phZoom">Tamaño</label><div class="phzoom"><span aria-hidden="true">−</span><input type="range" id="phZoom" min="1" max="4" step="0.01" value="1"><span aria-hidden="true">+</span></div>
  <div class="add" style="align-items:center"><button class="btn" type="button" id="phOk">Guardar foto</button><button class="btn ghost" type="button" id="phCancel">Cancelar</button></div>`;
  document.body.appendChild(dlg);
  cv = dlg.querySelector('#phCv');
  dlg.addEventListener('click', ev => {
    const b = ev.target.closest('[data-phfmt]');
    if (b) {
      st.fmt = b.dataset.phfmt;
      draw();
    }
  });
  document.getElementById('phZoom').addEventListener('input', ev => {
    st.z = +ev.target.value;
    draw();
  });
  let drag = null;
  cv.addEventListener('pointerdown', ev => {
    drag = { x: ev.clientX, y: ev.clientY };
    cv.setPointerCapture(ev.pointerId);
  });
  cv.addEventListener('pointermove', ev => {
    if (!drag) return;
    const [, , sw, sh] = region(),
      r = cv.getBoundingClientRect();
    st.cx -= (ev.clientX - drag.x) * sw / r.width / img.naturalWidth;
    st.cy -= (ev.clientY - drag.y) * sh / r.height / img.naturalHeight;
    drag = { x: ev.clientX, y: ev.clientY };
    draw();
  });
  const end = () => (drag = null);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', ev => {
    ev.preventDefault();
    st.z = clamp(st.z * (ev.deltaY < 0 ? 1.06 : 1 / 1.06), 1, 4);
    draw();
  }, { passive: false });
  document.getElementById('phCancel').onclick = () => dlg.close();
  document.getElementById('phOk').onclick = () => {
    const e = EVENTS[st.ei];
    if (!e) return dlg.close();
    e.invImg = output();
    e.invImgSrc = st.src;
    e.invFmt = st.fmt;
    e.invCrop = { z: st.z, cx: st.cx, cy: st.cy };
    save();
    dlg.close();
    onDone && onDone();
  };
  window.addEventListener('resize', () => { if (dlg.open) draw(); });
}

