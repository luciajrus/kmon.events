// Exportar el resumen de un evento: PDF (a través de imprimir), compartir o copiar como texto.
import { EVENTS } from '../data/seed.js';
import { cenaDe, cenan, analyse, contratado, nameOf, noHecha, previstos, prog, stOf } from '../lib/domain.js';
import { d, esc, fdate, fmt } from '../lib/format.js';
import { S } from '../state/store.js';

const xdlg = document.getElementById('xdlg');

const longDate = s => d(s).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const paidOf = v => Math.min(+v[4] || 0, +v[3] || 0);
const dueOf = v => !contratado(v) ? 0 : Math.max(0, (+v[3] || 0) - (+v[4] || 0));

const datos = v => v[6] ? [v[6].per, v[6].tel, v[6].mail].filter(Boolean).join(', ') : ''; // contacto; las notas no se exportan

function data(e) {
  const A = analyse(e);
  A.miss = [...A.cerrar.map(k => ({ hi: 0, t: e.tasks[k][0], s: e.tasks[k][1] + ' · sin cerrar' })), ...A.miss];
  const
    active = e.vendors.filter(v => v[2] !== 'Descartado'),
    pend = e.tasks.filter(t => !t[3]).slice().sort((a, b) => a[2].localeCompare(b[2])),
    c = k => e.gl.filter(p => p.rsvp === k).length,
    menus = e.gl.filter(p => p.rsvp !== 'No' && p.menu),
    sched = (e.sched || []).slice().sort((a, b) => a[0].localeCompare(b[0]));
  return { A, active, pend, si: c('Sí'), no: c('No'), pe: c('Pendiente'), menus, sched, p: prog(e) };
}

// Quienes asisten pero no se quedan a cenar.
const noCenan = e => e.gl.filter(g => g.rsvp === 'Sí' && !cenaDe(g)).map(g => (g.n + ' ' + g.a).trim());

export function summaryText(e) {
  const { A, active, pend, si, no, pe, menus, sched, p } = data(e);
  const L = [];
  L.push(`RESUMEN · ${e.name}`);
  L.push(`${e.type} · ${longDate(e.date)}`);
  L.push(`${e.place || 'Lugar sin definir'} · ${previstos(e)}${e.tema ? ' · Temática: ' + e.tema : ''}`);
  L.push(`${p}% preparado · ${A.left >= 0 ? 'faltan ' + A.left + ' días' : 'ya celebrado'}`);
  L.push('');
  L.push('QUÉ FALTA');
  L.push(...(A.miss.length ? A.miss.map(m => `- ${m.t} (${m.s})`) : ['- No falta nada.']));
  L.push('');
  L.push('PRESUPUESTO');
  if (e.budget > 0) L.push(`Presupuesto: ${fmt(e.budget)}`);
  L.push(`Contratado: ${fmt(A.spent)} · Pagado: ${fmt(A.paid)} · Falta por pagar: ${fmt(A.spent - A.paid)}`);
  active.forEach(v => L.push(`- ${v[0]} (${v[1]}, ${v[2].toLowerCase()}): ${fmt(v[3])} · pagado ${fmt(paidOf(v))}${contratado(v) ? ' · falta ' + fmt(dueOf(v)) : ''}${datos(v) ? ' · ' + datos(v) : ''}`));
  L.push('');
  L.push(`TAREAS PENDIENTES (${pend.length} de ${e.tasks.length})`);
  L.push(...(pend.length ? pend.map(t => `- ${fdate(t[2])} · ${t[0]} (${t[1]}${t[4] ? ', ' + nameOf(t[4]) : ''})`) : ['- Todas hechas.']));
  L.push('');
  L.push('INVITADOS');
  L.push(`Asisten: ${si} · No asisten: ${no} · No contestan: ${pe}`);
  if (e.cena) L.push(`Se quedan a cenar: ${cenan(e).t} personas${noCenan(e).length ? ' · No cenan: ' + noCenan(e).join(', ') : ''}`);
  menus.forEach(g => L.push(`- ${g.n} ${g.a}: ${g.menu}`));
  if (sched.length) {
    L.push('');
    L.push('CRONOGRAMA DEL DÍA');
    sched.forEach(x => L.push(`${x[0]}  ${x[1]}`));
  }
  return L.join('\n');
}

export function summaryHTML(e) {
  const { A, active, pend, si, no, pe, menus, sched, p } = data(e);
  const today = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const kpi = (b, s) => `<div><b>${b}</b><span>${s}</span></div>`;
  return `<header><div class="ps-brand">K·mon <i>events</i></div><small>Resumen del evento · ${esc(today)}</small></header>
 <h1>${esc(e.name)}</h1>
 <p class="ps-meta">${esc(e.type)} · ${esc(longDate(e.date))}<br>${esc(e.place || 'Lugar sin definir')} · ${previstos(e)}${e.tema ? ' · Temática: ' + esc(e.tema) : ''}</p>
 <div class="ps-kpis">${kpi(p + '%', 'preparado')}${kpi(A.left >= 0 ? A.left : '—', A.left >= 0 ? (A.left === 1 ? 'día para el evento' : 'días para el evento') : 'ya celebrado')}${kpi(e.tasks.filter(t => t[3] && !noHecha(t)).length + '/' + e.tasks.filter(t => !noHecha(t)).length, 'tareas hechas')}${kpi(si, 'invitados confirmados')}</div>
 <section><h2>Qué falta</h2>${A.miss.length ? `<ul>${A.miss.map(m => `<li class="${m.hi ? 'hi' : ''}">${esc(m.t)} <small>${esc(m.s)}</small></li>`).join('')}</ul>` : '<p>No falta nada. Todo está al día.</p>'}</section>
 <section><h2>Presupuesto</h2><div class="ps-kpis sm">${e.budget > 0 ? kpi(fmt(e.budget), 'presupuesto') : ''}${kpi(fmt(A.spent), 'contratado')}${kpi(fmt(A.paid), 'pagado')}${kpi(fmt(A.spent - A.paid), 'falta por pagar')}</div>
 ${active.length ? `<table><thead><tr><th>Proveedor</th><th>Estado</th><th class="n">Importe</th><th class="n">Pagado</th><th class="n">Falta</th></tr></thead><tbody>${active.map(v => `<tr><td>${esc(v[0])}<small>${esc(v[1])}</small>${datos(v) ? `<small>${esc(datos(v))}</small>` : ''}</td><td>${esc(v[2])}</td><td class="n">${fmt(v[3])}</td><td class="n">${fmt(paidOf(v))}</td><td class="n">${!contratado(v) ? '—' : dueOf(v) ? fmt(dueOf(v)) : 'Pagado'}</td></tr>`).join('')}</tbody></table>` : '<p>Aún no hay proveedores.</p>'}</section>
 <section><h2>Tareas pendientes <small>${pend.length} de ${e.tasks.length}</small></h2>${pend.length ? `<table><tbody>${pend.map(t => `<tr><td class="d">${esc(fdate(t[2]))}</td><td>${esc(t[0])}<small>${esc(t[1])}${stOf(t) === 'En curso' ? ' · en curso' : ''}${t[4] ? ' · ' + esc(nameOf(t[4])) : ''}</small></td></tr>`).join('')}</tbody></table>` : '<p>Todas las tareas están hechas.</p>'}</section>
 <section><h2>Invitados</h2><p>Asisten <b>${si}</b> · No asisten <b>${no}</b> · No contestan <b>${pe}</b></p>${e.cena ? `<p>Se quedan a cenar <b>${cenan(e).t}</b> personas, con acompañantes${noCenan(e).length ? ' · No cenan: ' + noCenan(e).map(esc).join(', ') : ''}</p>` : ''}${menus.length ? `<h3>Menús y alergias</h3><ul>${menus.map(g => `<li>${esc(g.n)} ${esc(g.a)} <small>${esc(g.menu)}</small></li>`).join('')}</ul>` : ''}</section>
 ${sched.length ? `<section><h2>Cronograma del día</h2><table><tbody>${sched.map(x => `<tr><td class="d">${esc(x[0])}</td><td>${esc(x[1])}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
}

function printSummary(e) {
  const box = document.getElementById('printSum'),
    old = document.title;
  box.innerHTML = summaryHTML(e);
  document.body.classList.add('printing');
  document.title = 'Resumen · ' + e.name;
  const done = () => {
    document.body.classList.remove('printing');
    document.title = old;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => {
    window.print();
    // Algunos navegadores no avisan al terminar: se limpia igualmente pasado un rato.
    setTimeout(() => document.body.classList.contains('printing') && !matchMedia('print').matches && done(), 1500);
  }, 60);
}

export function openExport() {
  const e = EVENTS[S.cur],
    txt = summaryText(e);
  document.getElementById('xSub').textContent = e.name + ' · ' + fdate(e.date);
  const opt = (act, ic, t, sub) => `<button class="sopt" type="button" data-xact="${act}"><span class="sic">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  document.getElementById('xOpts').innerHTML = opt('pdf', 'PDF', 'Guardar como PDF o imprimir', 'En la ventana que se abre, elige «Guardar como PDF»') +
    (navigator.share ? opt('share', '↗', 'Compartir resumen', 'Por WhatsApp, correo u otra app, como texto') : `<a class="sopt" href="mailto:?subject=${encodeURIComponent('Resumen · ' + e.name)}&body=${encodeURIComponent(txt)}"><span class="sic">@</span><span><b>Enviar por email</b><small>Abre tu correo con el resumen escrito</small></span></a>`) +
    opt('copy', 'Aa', 'Copiar como texto', 'Para pegarlo donde quieras');
  document.getElementById('xMsg').textContent = '';
  try {
    xdlg.showModal();
  } catch (x) {
    xdlg.setAttribute('open', '');
  }
}

export function init() {
  document.getElementById('xClose').onclick = () => xdlg.close();
  document.getElementById('xOpts').addEventListener('click', ev => {
    const b = ev.target.closest('[data-xact]');
    if (!b) return;
    const e = EVENTS[S.cur],
      m = document.getElementById('xMsg'),
      act = b.dataset.xact;
    if (act === 'pdf') {
      xdlg.close();
      printSummary(e);
    }
    if (act === 'share') navigator.share({ title: 'Resumen · ' + e.name, text: summaryText(e) }).catch(() => {});
    if (act === 'copy') (navigator.clipboard ? navigator.clipboard.writeText(summaryText(e)) : Promise.reject()).then(() => {
      m.textContent = 'Resumen copiado. Ya puedes pegarlo.';
    }, () => {
      m.textContent = 'No se ha podido copiar en este navegador.';
    });
  });
}
