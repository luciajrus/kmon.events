// Diálogo genérico de edición (eventos, tareas, proveedores, invitados, cronograma, documentos).
import { render } from '../app/router.js';
import { AREAS, STS, TPL, VST } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { NO_HECHA, cenaDe, hasB, idOf, nameOf, noHecha, pasado, stOf, teamFor } from '../lib/domain.js';
import { schedFrom } from '../lib/brief.js';
import { esc } from '../lib/format.js';
import { stepper } from './stepper.js';
import { save } from '../services/persistence.js';
import { S } from '../state/store.js';

export // --------- edición genérica ---------
const edlg = document.getElementById('edlg');

export function openEdit(title, fields, onSave, onDel) {
  document.getElementById('edTitle').textContent = title;
  document.getElementById('edFields').innerHTML = fields.map((f, i) => `<label for="ef${i}">${f.l}</label>${f.t === 'stepper' ? stepper('ef' + i, f.v, f.max || 20) : f.o ? `<select id="ef${i}">${f.o.map(o => `<option ${o === f.v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : f.t === 'area' ? `<textarea id="ef${i}" rows="3">${esc(f.v ?? '')}</textarea>` : `<input id="ef${i}" type="${f.t || 'text'}" value="${esc(f.v ?? '')}" ${f.req ? 'required' : ''} ${f.ro ? 'readonly class="ro"' : ''}>${f.hint ? `<small class="meta" style="display:block;font-size:13px;margin-top:4px">${f.hint}</small>` : ''}`}`).join('');
  S.edSave = () => onSave(fields.map((f, i) => {
    const v = document.getElementById('ef' + i).value.trim();
    return f.t === 'number' || f.t === 'stepper' ? +v || 0 : v;
  }));
  S.edDel = onDel;
  document.getElementById('edDel').hidden = !onDel;
  document.querySelector('#edForm .btn').textContent = 'Guardar';
  try {
    edlg.showModal();
  } catch (x) {
    edlg.setAttribute('open', '');
  }
}

export function edit(kind, i) {
  const e = EVENTS[S.cur];
  if (kind === 'event') openEdit('Editar evento', [{
    l: 'Nombre',
    v: e.name,
    req: 1
  }, {
    l: 'Tipo',
    v: e.type,
    o: Object.keys(TPL)
  }, {
    l: 'Fecha',
    v: e.date,
    t: 'date',
    req: 1
  }, {
    l: 'Hora',
    v: e.sched[0]?.[0] || '',
    t: 'time'
  }, {
    l: 'Lugar',
    v: e.place
  }, {
    l: 'Invitados previstos',
    v: e.guests,
    t: 'number'
  }, {
    l: '¿Incluye cena?',
    v: e.cena ? 'Sí' : 'No',
    o: ['Sí', 'No']
  }, {
    l: '¿Hay presupuesto?',
    v: hasB(e) ? 'Sí' : 'No',
    o: ['Sí', 'No']
  }, {
    l: 'Cantidad del presupuesto (€), opcional',
    v: e.budget || '',
    t: 'number'
  }, {
    l: 'Temática (déjalo vacío si no hay)',
    v: e.tema || ''
  }], v => {
    const hora = v.splice(3, 1)[0];
    [e.name, e.type, e.date, e.place, e.guests] = v;
    // La hora del evento es la primera del cronograma (la misma que enseña la invitación).
    if (hora && e.sched.length) e.sched[0][0] = hora;
    else if (hora) e.sched = schedFrom({}, hora, e.type);
    e.sched.sort((a, b) => a[0].localeCompare(b[0]));
    e.cena = v[5] === 'Sí' ? 1 : 0;
    e.hasBudget = v[6] === 'Sí';
    e.budget = e.hasBudget ? v[7] : 0;
    e.tema = v[8];
  }, () => {
    EVENTS.splice(S.cur, 1);
    S.cur = 0;
    S.page = 'eventos';
  });
  if (kind === 'task') {
    const t = e.tasks[i];
    openEdit('Editar tarea', [{
      l: 'Tarea',
      v: t[0],
      req: 1
    }, {
      l: 'Área',
      v: t[1],
      o: AREAS
    }, {
      l: 'Fecha límite',
      v: t[2],
      t: 'date',
      req: 1
    }, {
      l: 'Estado',
      v: stOf(t),
      o: pasado(e) || noHecha(t) ? [...STS, NO_HECHA] : STS
    }, {
      l: 'Responsable',
      v: nameOf(t[4]),
      o: ['Sin asignar', ...teamFor(e).map(c => c.n)]
    }], v => {
      e.tasks[i] = [v[0], v[1], v[2], v[3] === 'Hecha' || v[3] === NO_HECHA ? 1 : 0, idOf(v[4], e), v[3]];
    }, () => e.tasks.splice(i, 1));
  }
  if (kind === 'vendor') {
    const t = e.vendors[i], K = t[6] || {};
    openEdit('Editar proveedor', [{
      l: 'Nombre',
      v: t[0],
      req: 1
    }, {
      l: 'Categoría',
      v: t[1],
      req: 1
    }, {
      l: 'Estado',
      v: t[2],
      o: VST
    }, {
      l: 'Importe (€)',
      v: t[3],
      t: 'number'
    }, {
      l: 'Pagado (€)',
      v: t[4],
      t: 'number'
    }, {
      l: 'Persona de contacto',
      v: K.per
    }, {
      l: 'Teléfono',
      v: K.tel,
      t: 'tel'
    }, {
      l: 'Email',
      v: K.mail,
      t: 'email'
    }, {
      l: 'Notas',
      v: K.nota,
      t: 'area'
    }], v => {
      const [per, tel, mail, nota] = v.slice(5);
      e.vendors[i] = [...v.slice(0, 5), null, { per, tel, mail, nota }];
    }, () => e.vendors.splice(i, 1));
  }
  if (kind === 'guest') {
    const g = e.gl[i];
    openEdit('Editar invitado', [{
      l: 'Nombre',
      v: g.n,
      req: 1
    }, {
      l: 'Apellidos',
      v: g.a
    }, {
      l: 'Teléfono',
      v: g.tel,
      t: 'tel'
    }, {
      l: 'Email',
      v: g.mail,
      t: 'email'
    }, {
      l: 'Asistencia',
      v: g.rsvp,
      o: ['Sí', 'Pendiente', 'No']
    }, {
      l: 'Acompañantes',
      v: +g.plus || 0,
      t: 'stepper'
    }, {
      l: 'Menú o alergias',
      v: g.menu
    }, ...(e.cena ? [{
      l: '¿Se queda a cenar?',
      v: cenaDe(g) ? 'Sí' : 'No',
      o: ['Sí', 'No']
    }] : [])], v => {
      Object.assign(g, {
        n: v[0],
        a: v[1],
        tel: v[2],
        mail: v[3],
        rsvp: v[4],
        plus: Math.max(0, Math.round(+v[5] || 0)),
        menu: v[6]
      });
      if (e.cena) g.cena = v[7] === 'No' ? 0 : 1;
    }, () => e.gl.splice(i, 1));
  }
  if (kind === 'sched') {
    const t = e.sched[i];
    openEdit('Editar momento', [{
      l: 'Hora',
      v: t[0],
      t: 'time',
      req: 1
    }, {
      l: 'Qué pasa',
      v: t[1],
      req: 1
    }], v => {
      e.sched[i] = v;
      e.sched.sort((a, b) => a[0].localeCompare(b[0]));
    }, () => e.sched.splice(i, 1));
  }
  if (kind === 'doc') {
    const f = e.docs[i];
    openEdit('Editar documento', [{
      l: 'Nombre',
      v: f.name,
      req: 1
    }, {
      l: 'Categoría',
      v: f.cat,
      o: ['Factura', 'Contrato', 'Presupuesto', 'Seguro', 'Otro']
    }, {
      l: 'Importe (€), si aplica',
      v: f.amount || '',
      t: 'number'
    }], v => {
      f.name = v[0];
      f.cat = v[1];
      f.amount = v[2];
    }, () => e.docs.splice(i, 1));
  }
}

// --------- archivos ---------

export function init() {
  document.getElementById('edForm').addEventListener('submit', ev => {
    ev.preventDefault();
    S.edSave && S.edSave();
    edlg.close();
    save();
    render();
  });
  document.getElementById('edCancel').onclick = () => edlg.close();
  document.getElementById('edDel').onclick = ev => {
    if (!S.delArm) {
      S.delArm = 1;
      ev.target.textContent = '¿Seguro? Pulsa otra vez';
      return;
    }
    S.delArm = 0;
    ev.target.textContent = 'Eliminar';
    S.edDel && S.edDel();
    edlg.close();
    save();
    render();
  };
  edlg.addEventListener('close', () => {
    S.delArm = 0;
    document.getElementById('edDel').textContent = 'Eliminar';
  });
}
