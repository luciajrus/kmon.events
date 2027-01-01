// Diálogo de creación de evento.
// Por defecto se abre una página en blanco (briefForm) donde se describe el evento con texto libre;
// al pulsar "Crear evento" se analiza (sin IA, ver src/lib/brief.js) y se muestra
// una revisión editable (reviewForm) antes de crear. El formulario clásico (newForm) sigue disponible.
import { val } from '../app/events.js';
import { render } from '../app/router.js';
import { TODAY, TPL } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { PL, activeEv } from '../lib/domain.js';
import { TYPES, analyzeBrief, schedFrom } from '../lib/brief.js';
import { d, esc, fmt, iso } from '../lib/format.js';
import { save } from '../services/persistence.js';
import { S } from '../state/store.js';

export const dlg = document.getElementById('dlg');

const $ = id => document.getElementById(id);
let draft = null;

// Muestra uno de los tres pasos: 'brief' (página en blanco), 'review' (revisión) o 'form' (formulario clásico).
export function step(name) {
  $('briefForm').hidden = name !== 'brief';
  $('reviewForm').hidden = name !== 'review';
  $('newForm').hidden = name !== 'form';
  dlg.classList.toggle('wide', name !== 'form');
  if (name === 'brief') setTimeout(() => $('nBrief').focus(), 30);
  if (name === 'form') drawTypes();
  dlg.scrollTop = 0;
}

function drawReview() {
  const r = draft;
  const falta = [!r.date && 'la fecha', !r.hora && 'la hora', !r.place && 'el lugar', !r.guests && 'cuántas personas sois'].filter(Boolean);
  $('rvSrc').textContent = 'Hemos repartido lo que has escrito. ' + (falta.length ? 'No has dicho ' + falta.join(', ').replace(/, ([^,]*)$/, ' ni $1') + ': puedes completarlo aquí.' : 'Repasa que esté todo bien antes de crearlo.');
  $('rName').value = r.name;
  $('rDate').value = r.date;
  $('rHora').value = r.hora;
  dateHint();
  $('rType').innerHTML = TYPES.map(t => `<option${t === r.type ? ' selected' : ''}>${t}</option>`).join('');
  $('rGuests').value = r.guests || '';
  $('rBudget').value = r.budget || '';
  $('rCena').value = incluyeCena(r.brief) ? 'Sí' : 'No';
  $('rTema').value = r.tema;
  $('rPlace').value = r.place;
  budgetHint();
  drawTasks();
  drawVendors();
}

// El texto libre habla de una cena ("cena", "cenar", "cenamos"…) y no dice que no la haya.
export const incluyeCena = t => /(^|[^\p{L}])cen(a|as|ar|amos|aremos|an)(?!\p{L})/iu.test(t || '') && !/(^|[^\p{L}])(sin|no (hay|habrá|incluye|haremos|queremos))\s+(una\s+|la\s+)?cenar?(?!\p{L})/iu.test(t);

// Debajo de la fecha, el día de la semana; o lo que se ha escrito si no llega a ser un día concreto ("en junio").
function dateHint() {
  const v = $('rDate').value;
  $('rDateHint').textContent = v ? d(v).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' }).replace(/^./, c => c.toUpperCase()) : draft.dateNote ? `Has escrito «${draft.dateNote}». Elige el día.` : '';
}

function budgetHint() {
  const per = draft.budgetPerPerson,
    g = +$('rGuests').value || 0;
  $('rBudgetHint').textContent = per ? (g ? `${g} personas × ${fmt(per)} = ${fmt(Math.round(per * g))}` : `${fmt(per)} por persona`) : '';
}

function drawTasks() {
  const on = draft.tasks.filter(t => !t.off).length;
  $('rvCount').textContent = `· ${on} ${on === 1 ? 'tarea' : 'tareas'}`;
  $('rvTasks').innerHTML = draft.tasks.map((t, i) => `<div class="rv-task${t.off ? ' off' : ''}"><input type="checkbox" data-rvt="${i}" ${t.off ? '' : 'checked'} aria-label="Incluir tarea"><input type="text" data-rvtx="${i}" value="${esc(t.t)}" aria-label="Texto de la tarea"><span class="tag${t.done ? ' ok' : ''}">${t.done ? 'Ya hecho' : esc(t.area)}</span></div>`).join('') || '<p class="meta">No hemos encontrado tareas. Podrás añadirlas dentro del evento.</p>';
}

function drawVendors() {
  $('rvVendors').innerHTML = draft.vendors.map((v, i) => `<button type="button" class="chip" data-rvv="${i}" aria-label="Quitar ${esc(v)}">${esc(v)} <b>×</b></button>`).join('') + `<div class="rv-add" style="flex-basis:100%"><input id="rvNewV" placeholder="Añadir otro (p. ej. Fotografía)"><button type="button" class="btn ghost" id="rvAddV">Añadir</button></div>`;
}

function addVendor() {
  const v = $('rvNewV').value.trim();
  if (v && !draft.vendors.some(x => x.toLowerCase() === v.toLowerCase())) draft.vendors.push(v.charAt(0).toUpperCase() + v.slice(1));
  drawVendors();
  $('rvNewV').focus();
}

function resetAll() {
  $('briefForm').reset();
  $('newForm').reset();
  $('briefErr').hidden = true;
  draft = null;
  setTema(false);
  setBud(false);
  setCena(false);
}

export function drawTypes() {
  document.getElementById('types').innerHTML = Object.keys(TPL).map(k => `<button type="button" class="${k === S.newType ? 'on' : ''}" data-type="${k}">${k}</button>`).join('');
  const T = TPL[S.newType];
  document.getElementById('tplInfo').textContent = `Se crearán ${T.t.length} tareas con fechas calculadas desde el día del evento${T.v.length ? ` y se vigilará${T.v.length > 1 ? 'n' : ''} ${T.v.length} proveedor${T.v.length > 1 ? 'es imprescindibles' : ' imprescindible'}: ${T.v.join(', ').toLowerCase()}` : ''}.`;
}

export function setTema(on) {
  document.getElementById('temaBox').hidden = !on;
  document.querySelectorAll('#temaYN button').forEach(b => b.className = b.dataset.tyn === 'si' === on ? on ? 'si' : 'no' : '');
  if (on) document.getElementById('nTema').focus();
}

let nCena = false;
export function setCena(on) {
  nCena = on;
  document.querySelectorAll('#cenaYN button').forEach(b => b.className = b.dataset.cyn === 'si' === on ? on ? 'si' : 'no' : '');
}

export function setBud(on) {
  document.getElementById('budBox').hidden = !on;
  document.querySelectorAll('#budYN button').forEach(b => b.className = b.dataset.byn === 'si' === on ? on ? 'si' : 'no' : '');
  if (on) document.getElementById('nBudget').focus();
}

export function init() {
  document.getElementById('types').addEventListener('click', ev => {
    const b = ev.target.closest('[data-type]');
    if (b) {
      S.newType = b.dataset.type;
      drawTypes();
    }
  });
  document.getElementById('newBtn').onclick = () => {
    if (activeEv() >= PL().ev) {
      S.flash = 'Has llegado al límite de ' + PL().ev + ' evento' + (PL().ev > 1 ? 's' : '') + ' activo' + (PL().ev > 1 ? 's' : '') + ' de tu plan ' + PL().n + '. Mejora tu plan para crear más.';
      S.page = 'cuenta';
      render();
      window.scrollTo(0, 0);
      return;
    }
    step('brief');
    try {
      dlg.showModal();
    } catch (e) {
      dlg.setAttribute('open', '');
    }
  };
  document.getElementById('cancel').onclick = () => dlg.close();
  dlg.addEventListener('click', ev => {
    if (ev.target.closest('[data-dclose]')) dlg.close();
  });
  $('toForm').onclick = () => {
    const txt = $('nBrief').value.trim();
    if (txt && !$('nName').value) $('nName').value = txt.split(/[.\n]/)[0].slice(0, 60);
    step('form');
  };
  $('toBrief').onclick = () => step('brief');
  $('rvBack').onclick = () => step('brief');

  // Página en blanco → análisis → revisión
  $('briefForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const txt = $('nBrief').value.trim();
    const err = $('briefErr');
    if (txt.length < 12) {
      err.textContent = 'Cuéntanos un poco más del evento para poder ordenarlo.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    const go = $('briefGo');
    go.disabled = true;
    go.textContent = 'Ordenando tu evento…';
    try {
      draft = await analyzeBrief(txt);
      drawReview();
      step('review');
    } catch (e) {
      err.textContent = 'No hemos podido ordenar el texto. Inténtalo de nuevo o usa el formulario.';
      err.hidden = false;
    } finally {
      go.disabled = false;
      go.textContent = 'Crear evento';
    }
  });
  $('rDate').addEventListener('input', dateHint);
  $('rGuests').addEventListener('input', () => {
    budgetHint();
    const per = draft && draft.budgetPerPerson,
      g = +$('rGuests').value || 0;
    if (per && g) $('rBudget').value = Math.round(per * g);
  });
  $('rvTasks').addEventListener('change', ev => {
    const c = ev.target.closest('[data-rvt]');
    if (c) {
      draft.tasks[+c.dataset.rvt].off = !c.checked;
      drawTasks();
    }
  });
  $('rvTasks').addEventListener('input', ev => {
    const x = ev.target.closest('[data-rvtx]');
    if (x) draft.tasks[+x.dataset.rvtx].t = x.value;
  });
  $('rvVendors').addEventListener('click', ev => {
    if (ev.target.closest('#rvAddV')) return addVendor();
    const b = ev.target.closest('[data-rvv]');
    if (b) {
      draft.vendors.splice(+b.dataset.rvv, 1);
      drawVendors();
    }
  });
  $('rvVendors').addEventListener('keydown', ev => {
    if (ev.target.id === 'rvNewV' && ev.key === 'Enter') {
      ev.preventDefault();
      addVendor();
    }
  });
  $('reviewForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const date = val('rDate');
    const base = d(date);
    const tasks = draft.tasks.filter(t => !t.off && t.t.trim()).map(t => {
      const x = new Date(base);
      x.setDate(x.getDate() - t.daysBefore);
      // Si el evento es pronto, lo que ya tocaría haber hecho queda para hoy, no como vencido.
      return [t.t.trim(), t.area, iso(x < TODAY ? TODAY : x), t.done ? 1 : 0];
    }).sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
    const budget = +val('rBudget') || 0;
    const tema = val('rTema');
    EVENTS.push({
      name: val('rName'),
      type: $('rType').value,
      date,
      place: val('rPlace'),
      guests: +val('rGuests') || 0,
      cena: val('rCena') === 'Sí' ? 1 : 0,
      hasBudget: budget > 0,
      budget,
      tema,
      tasks,
      vendors: [],
      need: draft.vendors.slice(),
      brief: draft.brief,
      gl: [],
      insp: [],
      docs: [],
      sched: schedFrom(draft, val('rHora'), $('rType').value)
    });
    S.cur = EVENTS.length - 1;
    S.page = 'detalle';
    S.tab = 'Resumen';
    save();
    dlg.close();
    resetAll();
    render();
  });

  document.getElementById('budYN').addEventListener('click', ev => {
    const b = ev.target.closest('[data-byn]');
    if (b) setBud(b.dataset.byn === 'si');
  });
  document.getElementById('cenaYN').addEventListener('click', ev => {
    const b = ev.target.closest('[data-cyn]');
    if (b) setCena(b.dataset.cyn === 'si');
  });
  document.getElementById('temaYN').addEventListener('click', ev => {
    const b = ev.target.closest('[data-tyn]');
    if (b) setTema(b.dataset.tyn === 'si');
  });
  document.getElementById('newForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const date = val('nDate');
    const base = d(date);
    const tasks = TPL[S.newType].t.map(([t, a, n]) => {
      const x = new Date(base);
      x.setDate(x.getDate() - n);
      return [t, a, iso(x), 0];
    });
    EVENTS.push({
      name: val('nName'),
      type: S.newType,
      date,
      place: '',
      guests: +val('nGuests') || 0,
      cena: nCena ? 1 : 0,
      hasBudget: !document.getElementById('budBox').hidden,
      budget: document.getElementById('budBox').hidden ? 0 : +val('nBudget') || 0,
      tema: document.getElementById('temaBox').hidden ? '' : val('nTema'),
      tasks,
      vendors: [],
      gl: [],
      insp: [],
      docs: [],
      sched: schedFrom({}, val('nHora'), S.newType)
    });
    S.cur = EVENTS.length - 1;
    S.page = 'detalle';
    S.tab = 'Resumen';
    save();
    dlg.close();
    ev.target.reset();
    setTema(false);
    setBud(false);
    setCena(false);
    render();
  });
}
