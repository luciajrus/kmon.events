// Ficha de un evento y sus pestañas: Resumen, Checklist, Invitados, Proveedores, Presupuesto, Cronograma, Temática y Documentos.
import { DLI, ED, SH } from '../components/icons.js';
import { av, invCard, lockCard, missList } from '../components/ui.js';
import { AREAS, TPL, VST } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { ensureInvTok } from '../services/invitaciones.js';
import { signedIn } from '../services/account.js';
import { analyse, contratado, porContratar, sinCubrir, defMsg, enLista, evCol, gastoDe, hasB, previstos, invLink, invTitle, noHecha, pasado, rank, sinCerrar, slugOf, stOf, vencida } from '../lib/domain.js';
import { d, esc, fdate, fmt, kb, quedan } from '../lib/format.js';
import { S } from '../state/store.js';
import { CAMPOS, confirma, limiteInv, obligable, pide } from '../lib/invitacion.js';
import { CENA } from '../components/icons.js';
import { cenaDe, cenan } from '../lib/domain.js';

// Datos de contacto de un proveedor (v[6]), debajo de su nombre.
const contacto = v => {
  const k = v[6] || {},
    l = [k.per && esc(k.per), k.tel && `<a href="tel:${esc(k.tel.replace(/[^\d+]/g, ''))}">${esc(k.tel)}</a>`, k.mail && `<a href="mailto:${esc(encodeURIComponent(k.mail).replace('%40', '@'))}">${esc(k.mail)}</a>`].filter(Boolean);
  return (l.length ? `<small class="vcon">${l.join('<br>')}</small>` : '') + (k.nota ? `<small class="vcon nota">${esc(k.nota)}</small>` : '');
};

// Resumen de un evento ya celebrado: lo que quedó pendiente, para cerrarlo, y los pagos que faltan.
const cierre = (e, A) => `<h2>Por cerrar</h2>${A.cerrar.length ? `<ul class="pl cierre">${A.cerrar.map(k => {
  const t = e.tasks[k];
  return `<li><span>${esc(t[0])}</span><small>${esc(t[1])}</small><select class="asis" data-cierre="${k}" aria-label="Cerrar ${esc(t[0])}"><option value="">Sin cerrar</option><option>Hecha</option><option>No se hizo</option><option>Para después</option></select></li>`;
}).join('')}</ul>${A.cerrar.length > 1 ? '<button class="linkbtn mas" type="button" data-cierretodo="1">Dar todas por hechas</button>' : ''}` : ''}${A.miss.length ? missList(A.miss) : ''}${A.cerrar.length + A.miss.length ? '' : '<p>No queda nada por cerrar.</p>'}`;

// Presupuesto: lo que hay presupuestado sin contratar, aparte de lo contratado, y cómo quedaría si se contrata.
const presupuestado = (e, A, PC) => {
  const q = e.budget - A.spent - PC.n;
  return !PC.n || pasado(e) ? '' : `<p class="meta" style="margin:4px 0 0">Presupuestado, sin contratar: ${fmt(PC.n)}${PC.varios ? ' (la oferta más barata de cada categoría)' : ''}.${e.budget > 0 ? q < 0 ? ` Si lo contratas, te pasas en ${fmt(-q)}.` : ` Si lo contratas, quedan ${fmt(q)}.` : ''}</p>`;
};

export function pDetalle() {
  const e = EVENTS[S.cur],
    A = analyse(e),
    PC = porContratar(e);
  const tabs = ['Resumen', 'Checklist', 'Invitados', 'Proveedores', 'Presupuesto', 'Cronograma', 'Temática', 'Documentos'];
  const cuando = d(e.date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  let h = `<div class="ph" style="--c:${evCol(e)}"><button class="back" data-page="eventos">‹ Todos los eventos</button>${e._shared ? `<p class="shared-band">Evento de <b>${esc(e._shared.quien)}</b>, compartido contigo. Los cambios que hagas los verá todo el equipo.</p>` : ''}<div class="phr"><div class="fecha" aria-hidden="true"><b>${d(e.date).getUTCDate()}</b><span>${d(e.date).toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' })}<br>${d(e.date).getUTCFullYear()}</span></div><div class="info"><h1>${esc(e.name)}</h1><p>${cuando[0].toUpperCase() + cuando.slice(1)}${e.sched?.[0]?.[0] ? ', a las ' + esc(e.sched[0][0]) : ''}. ${esc(e.place || 'Lugar sin definir')}${/[.!?]$/.test(e.place || '') ? '' : '.'} ${previstos(e)}, ${enLista(e)} en la lista.</p>${e.tema ? `<p>Temática: ${esc(e.tema)}</p>` : ''}</div><div class="pq"><b>${quedan(e.date)}</b><div class="hacts"><button class="edbtn" data-export="1" aria-label="Exportar resumen">${DLI} Exportar</button><button class="edbtn" data-edit="event:0" aria-label="Editar evento">Editar</button></div></div></div>
 <nav class="tabs">${tabs.map(t => `<button class="${t === S.tab ? 'on' : ''}" data-tab="${t}">${t}${t === 'Resumen' && A.miss.length + A.cerrar.length ? ' (' + (A.miss.length + A.cerrar.length) + ')' : ''}</button>`).join('')}</nav></div>`;
  if (S.tab === 'Resumen') {
    h += `<div class="rs" style="--c:${evCol(e)}"><section>${pasado(e) ? cierre(e, A) : `<h2>Qué te falta</h2>${A.miss.length ? missList(A.miss) : '<p>No falta nada. Todo está al día.</p>'}`}</section>
  <section><h2>Por áreas</h2><div class="ars">${AREAS.map(a => {
      const [x, y] = A.score[a],
        n = Math.min(y, 12);
      return `<button data-go="${a}"><span>${a}</span><em>${!y ? 'Nada pendiente' : x === y ? 'Al día' : x + ' de ' + y}</em>${y && x < y ? `<i aria-hidden="true">${[...Array(n)].map((_, k) => `<u${k < Math.round(x / y * n) ? ' class="x"' : ''}></u>`).join('')}</i>` : ''}</button>`;
    }).join('')}</div>
  <h2>Dinero</h2><dl class="cuentas">${e.budget > 0 ? `<div><dt>Presupuesto</dt><dd>${fmt(e.budget)}</dd></div>` : ''}<div><dt>Contratado</dt><dd>${fmt(A.spent)}</dd></div><div><dt>Pagado</dt><dd>${fmt(A.paid)}</dd></div><div class="tot"><dt>Falta por pagar</dt><dd>${fmt(A.spent - A.paid)}</dd></div>${PC.n && !pasado(e) ? `<div><dt>Presupuestado, sin contratar</dt><dd>${fmt(PC.n)}</dd></div>` : ''}</dl></section></div>`;
  }
  if (S.tab === 'Checklist') {
    h += `<section class="card"><h2>Checklist de ${esc(e.type.toLowerCase())}</h2><p class="meta" style="margin-top:-6px">Marca la casilla para tachar una tarea. Con ✎ cambias el texto, la fecha o la borras.</p>` + e.tasks.map((t, i) => {
      const tag = noHecha(t) ? '<span class="tag">No se hizo</span>' : sinCerrar(e, t) ? '<span class="tag">Sin cerrar</span>' : t[3] ? '<span class="tag ok">Hecho</span>' : vencida(e, t) ? '<span class="tag late">Vencida</span>' : `<span class="tag">${fdate(t[2])}</span>`;
      return `<div class="row ${t[3] ? 'done' : ''}"><input type="checkbox" id="tk${i}" data-task="${i}" ${t[3] ? 'checked' : ''}><label class="t" for="tk${i}">${esc(t[0])} <small class="meta">· ${t[1]}${stOf(t) === 'En curso' ? ' · en curso' : ''}</small></label><span style="display:flex;gap:6px;align-items:center">${av(t[4])}${tag}</span><button class="ed" data-edit="task:${i}" aria-label="Editar tarea">${ED}</button></div>`;
    }).join('') + `<form class="add" id="addTask"><input id="tName" placeholder="Nueva tarea" required><select id="tArea">${AREAS.map(a => `<option>${a}</option>`).join('')}</select><input id="tDue" type="date" required value="${e.date}"><button class="btn">Añadir</button></form></section>`;
  }
  if (S.tab === 'Invitados') {
    const c = k => e.gl.filter(p => p.rsvp === k).length,
      came = e.gl.filter(p => p.vino).length;
    h += `<section class="card"><div class="seg"><button class="${S.gMode === 'lista' ? 'on' : ''}" data-gmode="lista">Lista</button><button class="${S.gMode === 'dia' ? 'on' : ''}" data-gmode="dia">Día del evento</button><button class="${S.gMode === 'inv' ? 'on' : ''}" data-gmode="inv">Invitación</button></div>`;
    if (S.gMode === 'inv') {
      ensureInvTok(e);
      const link = invLink(e),
        msg = (e.invMsg || defMsg(e)) + '\n\n' + link,
        resp = e.gl.filter(g => g.via);
      h += `<div class="two" style="margin-top:6px"><div>${invCard(e)}
   <h2 style="margin-top:20px">Así se verá en WhatsApp</h2><div class="wa"><div class="bub"><div class="og${e.invImg && e.invFmt === 'peque' ? ' sm' : ''}">${e.invImg ? `<img src="${esc(e.invImg)}" alt="">` : `<div class="ogph">${esc(invTitle(e))}</div>`}<div class="ogt"><b>${esc(invTitle(e))}</b><span>${d(e.date).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })} · ${confirma(e)}</span></div></div><p>${esc(e.invMsg || defMsg(e))}</p><p class="lk">${esc(link)}</p></div></div></div>
   <div><h2>Personaliza la invitación</h2>
   <label class="fl" for="invTitle">Título</label><input class="fi" id="invTitle" value="${esc(invTitle(e))}">
   <label class="fl" for="invSlug">Final del enlace</label><input class="fi" id="invSlug" value="${esc(slugOf(e))}" autocomplete="off">
   <label class="fl">Foto de portada</label><label class="drop" style="margin:0"><input type="file" id="fCover" accept="image/*">${e.invImg ? 'Cambiar la foto' : 'Sube una foto de los novios o del evento'}</label>${e.invImg ? `<span class="phacts"><button class="back" data-phedit="1">Editar foto</button><button class="back" data-nocover="1" style="color:var(--terra)">Quitar foto</button></span>` : ''}
   <label class="fl" for="invMsg">Mensaje</label><textarea id="invMsg" rows="4" class="fi">${esc(e.invMsg || defMsg(e))}</textarea>${e.invLugar === 0 && e.place && (e.invMsg || '').includes(e.place) ? '<p class="inv-aviso">El mensaje todavía dice el lugar.</p>' : ''}
   <label class="fl" for="invLim">Último día para responder (opcional)</label><input class="fi" id="invLim" type="date" max="${e.date}" value="${limiteInv(e)}">
   <h2 style="margin-top:20px">Qué se enseña y qué se pide</h2><ul class="pl cierre">${e.place ? `<li><span>Lugar</span><small>${esc(e.place)}</small><select class="asis" id="invLugar" aria-label="Lugar en la invitación"><option value="1">Se enseña</option><option value="0"${e.invLugar === 0 ? ' selected' : ''}>Oculto</option></select></li>` : ''}${CAMPOS.map(([k, n]) => `<li class="uno"><span>${n}</span><select class="asis" data-invpide="${k}" aria-label="${n}">${(obligable(k) ? [[1, 'Opcional'], [2, 'Obligatorio'], [0, 'No se pide']] : [[1, 'Se pide'], [0, 'No se pide']]).map(([v, t]) => `<option value="${v}"${pide(e, k) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></li>`).join('')}</ul>
   <div class="linkbox"><code id="linkTxt">${esc(link)}</code><button class="btn" data-copy="1">Copiar mensaje y enlace</button></div>
   <div class="add"><a class="btn ghost" style="text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn terra" data-guestview="${S.cur}">Ver como invitado</button></div>
   ${signedIn() ? `<div class="notebox">${S.invErr ? 'El enlace todavía no está activado. Vuelve a intentarlo en un momento; si sigue igual, revisa la configuración de invitaciones.' : 'Tus invitados abren el enlace y responden sin registrarse. Cada respuesta se añade sola a tu lista de invitados y aparece aquí abajo. La vista previa de WhatsApp es una simulación.'}</div>` : `<div class="notebox">Prototipo: el enlace ya se puede abrir, pero las respuestas se guardan solo en el navegador de quien responde, y la vista previa de WhatsApp es una simulación. En la app real cada invitación tendrá su propia página con este título y esta foto, que es lo que WhatsApp enseña al pegar el enlace.</div>`}
   <h2 style="margin-top:20px">Respuestas recibidas (${resp.length})</h2>${resp.length ? resp.map(g => `<div class="gl"><div><b>${esc(g.n)} ${esc(g.a)}</b><small>${g.rsvp === 'Sí' ? 'Asiste' : g.rsvp === 'No' ? 'No asiste' : 'No contesta'}${+g.plus ? ' · +' + +g.plus + ' acompañante' + (+g.plus > 1 ? 's' : '') : ''}${g.menu ? ' · ' + esc(g.menu) : ''}${g.note ? ' · "' + esc(g.note) + '"' : ''}</small></div></div>`).join('') : '<p class="meta">Aún no ha respondido nadie por el enlace.</p>'}</div></div>`;
    } else {
      const ci = S.gMode === 'dia',
        si = e.gl.filter(p => p.rsvp === 'Sí'),
        plusOf = p => p.rsvp !== 'No' ? +p.plus || 0 : 0,
        plusN = si.reduce((n, p) => n + plusOf(p), 0),
        // Día del evento: cada invitado cuenta con sus acompañantes; al llegar se descuentan todos.
        cameP = si.filter(p => p.vino).reduce((n, p) => n + 1 + plusOf(p), 0),
        totP = si.length + plusN,
        sub = (g, a) => `<small class="kpis-sub">${g} ${g === 1 ? 'invitado' : 'invitados'} + ${a} ${a === 1 ? 'acompañante' : 'acompañantes'}</small>`,
        cameG = si.filter(p => p.vino),
        leftG = si.filter(p => !p.vino),
        sel = S.gSel && S.gSel.ev === S.cur ? S.gSel.set : null,
        acc = p => plusOf(p) ? ' · <b>+' + plusOf(p) + ' acompañante' + (plusOf(p) > 1 ? 's' : '') + '</b>' : '',
        q = p => esc((p.n + ' ' + p.a + ' ' + p.tel + ' ' + p.mail).toLowerCase());
      // Cena: un toque cambia entre "Cena" y "No cena". Solo sale si el evento la incluye.
      const chip = (p, i) => `<button class="cena${cenaDe(p) ? ' on' : ''}" type="button" data-cena="${i}" aria-pressed="${cenaDe(p)}" aria-label="${esc(p.n)} ${esc(p.a)} se queda a cenar" title="${cenaDe(p) ? 'Se queda a cenar' : 'No se queda a cenar'}">${CENA}<span>${cenaDe(p) ? 'Cena' : 'No cena'}</span></button>`,
        C = cenan(e);
      h += `<div class="kpis" style="margin:0 0 6px">${ci ? `<div class="kpi"><b>${cameP}/${totP}</b><span>personas han llegado</span>${sub(cameG.length, cameG.reduce((n, p) => n + plusOf(p), 0))}</div><div class="kpi"><b>${Math.max(0, totP - cameP)}</b><span>faltan por llegar</span>${sub(leftG.length, leftG.reduce((n, p) => n + plusOf(p), 0))}</div>` : `<div class="kpi"><b>${totP}</b><span>${totP === 1 ? 'persona asiste' : 'personas asisten'}</span>${sub(si.length, plusN)}</div><div class="kpi"><b>${c('No')}</b><span>no asisten</span></div><div class="kpi"><b>${c('Pendiente')}</b><span>no contestan</span></div>`}${e.cena ? `<div class="kpi"><b>${C.t}</b><span>${C.t === 1 ? 'se queda a cenar' : 'se quedan a cenar'}</span>${sub(C.g, C.a)}</div>` : ''}</div>
   ${sel || e.cena ? '' : `<button class="linkbtn cenaev" type="button" data-cenaev="1">+ El evento incluye cena</button>`}
   <div class="gtools"><input class="search" id="gq" placeholder="Buscar por nombre, apellidos o contacto" autocomplete="off">${!ci && e.gl.length && !sel ? '<button class="btn ghost gsel-on" type="button" data-gselon="1">Seleccionar</button>' : ''}</div>`;
      if (ci) {
        h += `<p class="meta" style="margin:6px 0 0">Marca a cada persona cuando llegue; sus acompañantes se descuentan con ella.</p>` + e.gl.map((p, i) => ({
          p,
          i
        })).filter(x => x.p.rsvp === 'Sí').sort((a, b) => a.p.vino - b.p.vino || a.p.a.localeCompare(b.p.a)).map(({
          p,
          i
        }) => `<label class="ci ${p.vino ? 'in' : ''}" data-q="${q(p)}"><input type="checkbox" data-came="${i}" ${p.vino ? 'checked' : ''}><span><b>${esc(p.n)} ${esc(p.a)}</b><small class="meta" style="display:block;font-size:13px">${plusOf(p) ? '<b class="ci-plus">' + (1 + plusOf(p)) + ' personas</b> · ' + plusOf(p) + ' acompañante' + (plusOf(p) > 1 ? 's' : '') + ' · ' : ''}${esc(p.menu || 'Menú normal')}</small></span><span class="ci-r"><span class="tag ${p.vino ? 'ok' : ''}">${p.vino ? 'Ha llegado' : 'Esperando'}</span>${e.cena ? chip(p, i) : ''}</span></label>`).join('') || '<p class="meta">Todavía no hay nadie confirmado.</p>';
      } else if (sel) {
        h += `<div class="selbar" role="region" aria-label="Selección"><b id="selN">${sel.size} ${sel.size === 1 ? 'seleccionado' : 'seleccionados'}</b><button class="linkbtn" type="button" data-gselall="1">Seleccionar todos</button><span class="sp"></span><button class="btn danger-btn" type="button" data-gseldel="1"${sel.size ? '' : ' disabled'}>Eliminar</button><button class="btn ghost" type="button" data-gseloff="1">Cancelar</button></div>` +
          e.gl.map((p, i) => `<label class="gl gpick${sel.has(i) ? ' on' : ''}" data-q="${q(p)}"><input type="checkbox" data-gpick="${i}"${sel.has(i) ? ' checked' : ''} aria-label="Seleccionar a ${esc(p.n)} ${esc(p.a)}"><div><b>${esc(p.n)} ${esc(p.a)}</b><small>${[p.tel, p.mail].filter(Boolean).map(esc).join(' · ') || 'Sin contacto'}${acc(p)}</small></div><span class="gpick-st">${p.rsvp === 'Sí' ? 'Asiste' : p.rsvp === 'No' ? 'No asiste' : 'No contesta'}</span></label>`).join('');
      } else {
        h += (e.gl.length ? '' : '<p class="meta">Todavía no hay nadie en la lista.</p>') + e.gl.map((p, i) => `<div class="gl" data-q="${q(p)}"><div><b>${esc(p.n)} ${esc(p.a)}</b>${p.via ? ' <span class="via">Respondió por enlace</span>' : ''}<small>${[p.tel, p.mail].filter(Boolean).map(esc).join(' · ') || 'Sin contacto'}${acc(p)}${p.menu ? ' · ' + esc(p.menu) : ''}${p.note ? ' · "' + esc(p.note) + '"' : ''}</small></div><div class="gl-r">${e.cena && p.rsvp === 'Sí' ? chip(p, i) : ''}<select class="asis ${p.rsvp === 'Sí' ? 'si' : p.rsvp === 'No' ? 'no' : ''}" data-rsvpsel="${i}" aria-label="Asistencia de ${esc(p.n)} ${esc(p.a)}">${[['Sí', 'Asiste'], ['No', 'No asiste'], ['Pendiente', 'No contesta']].map(([v, t]) => `<option value="${v}"${p.rsvp === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div><button class="ed" data-edit="guest:${i}" aria-label="Editar invitado">${ED}</button></div>`).join('') + `<form class="add" id="addGuest"><input id="gN" placeholder="Nombre" required><input id="gA" placeholder="Apellidos"><input id="gT" type="tel" placeholder="Teléfono"><input id="gM" type="email" placeholder="Email"><button class="btn">Añadir</button></form><div class="gi-bar"><label class="btn ghost gi-btn"><input type="file" id="fGuests" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">Importar Excel o CSV</label><button class="btn ghost gi-btn" type="button" data-gxopen="1"${e.gl.length ? '' : ' disabled'}>Exportar PDF o Excel</button><span class="meta">Columnas como nombre, apellidos, teléfono, email o acompañantes. Si alguien ya está en la lista, no se repite.</span></div>`;
      }
    }
    h += `</section>`;
  }
  if (S.tab === 'Proveedores') {
    const need = sinCubrir(e);
    h += `<section class="card"><h2>Proveedores</h2>${e.vendors.length ? '' : '<p class="meta">Todavía no hay proveedores.</p>'}<div class="scroll provs"${e.vendors.length ? '' : ' hidden'}><table><thead><tr><th>Proveedor</th><th>Categoría</th><th>Estado</th><th style="text-align:right">Importe</th><th style="text-align:right">Pagado</th><th></th></tr></thead><tbody>${e.vendors.map((v, i) => `<tr><td>${esc(v[0])}${contacto(v)}</td><td>${esc(v[1])}</td><td><span class="tag ${contratado(v) ? 'ok' : v[2] === 'Descartado' ? '' : 'pend'}">${esc(v[2])}</span></td><td class="n">${fmt(v[3])}</td><td class="n">${fmt(v[4])}</td><td><button class="ed" data-edit="vendor:${i}" aria-label="Editar proveedor">${ED}</button></td></tr>`).join('')}</tbody></table></div>` + (need.length ? `<p class="meta" style="margin-top:14px"><b style="color:var(--terra)">Sin cubrir:</b> ${need.map(esc).join(', ')}</p>` : '') + `<form class="add" id="addVendor"><input id="vName" placeholder="Nombre" required><input id="vCat" placeholder="Categoría" list="cats" required><datalist id="cats">${(e.need || (TPL[e.type] || {
      v: []
    }).v).map(c => `<option>${esc(c)}</option>`).join('')}</datalist><select id="vSt">${VST.slice(0, 4).map(x => `<option>${x}</option>`).join('')}</select><input id="vCost" type="number" min="0" placeholder="Importe €"><button class="btn">Añadir</button></form></section>`;
  }
  if (S.tab === 'Presupuesto') {
    const B = e.budget > 0,
      hb = hasB(e),
      pct = B ? Math.min(100, Math.round(A.spent / e.budget * 100)) : 0;
    const cats = {};
    e.vendors.filter(v => gastoDe(v) > 0).forEach(v => {
      cats[v[1]] = (cats[v[1]] || 0) + gastoDe(v);
    });
    const ck = Object.entries(cats).sort((x, y) => y[1] - x[1]),
      mx = ck.length ? ck[0][1] : 1,
      pagos = e.vendors.map((v, i) => [v, i]).filter(([v]) => contratado(v) || +v[4] > 0);
    h += `<section class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">Presupuesto</h2><span class="tag" style="color:${hb ? 'var(--olive)' : 'var(--mut)'}">${hb ? B ? 'Presupuesto de ' + fmt(e.budget) : 'Hay presupuesto, sin cantidad' : 'Sin presupuesto'}</span></div>
  <div class="spent"><div class="sp2"><div><span class="meta">Contratado</span><b>${fmt(A.spent)}</b></div>${B ? `<div class="pc ${A.spent > e.budget ? 'over' : ''}"><b>${Math.round(A.spent / e.budget * 100)}%</b><span class="meta">del presupuesto</span></div>` : ''}</div>${B ? `<div class="bar" style="height:12px;margin-top:10px"><i class="${A.spent > e.budget ? 'lo' : ''}" style="width:${pct}%"></i></div><p class="left ${A.spent > e.budget ? 'over' : ''}">${A.spent > e.budget ? 'Te pasas en <b>' + fmt(A.spent - e.budget) + '</b>' : 'Quedan <b>' + fmt(e.budget - A.spent) + '</b> de ' + fmt(e.budget)}</p>` : `<p class="meta" style="margin:8px 0 0">Si sabéis la cantidad, ponla y verás el porcentaje y lo que queda. <button class="back" data-edit="event:0" style="display:inline;margin:0;color:var(--lav)">Poner cantidad</button></p>`}${presupuestado(e, A, PC)}</div>
  <div class="kpis" style="margin-top:12px">${B ? `<div class="kpi"><b>${fmt(e.budget)}</b><span>presupuesto total</span></div><div class="kpi"><b style="color:${A.spent > e.budget ? 'var(--terra)' : 'inherit'}">${fmt(e.budget - A.spent)}</b><span>${A.spent > e.budget ? 'por encima' : 'libre'}</span></div>` : ''}<div class="kpi"><b>${fmt(A.paid)}</b><span>pagado</span></div><div class="kpi"><b>${fmt(A.spent - A.paid)}</b><span>pendiente de pagar</span></div>${e.guests > 0 ? `<div class="kpi"><b>${fmt(Math.round(A.spent / e.guests))}</b><span>contratado por invitado</span>${B ? `<small class="kpis-sub">de ${fmt(Math.round(e.budget / e.guests))} previstos</small>` : ''}</div>` : ''}</div>
  ${ck.length ? `<h2 style="margin-top:22px">En qué se va el dinero</h2>${ck.map(([c, v]) => `<div class="area brk" style="cursor:default"><span>${esc(c)}</span><div class="bar"><i style="width:${Math.round(v / mx * 100)}%;background:var(--lav)"></i></div><span class="pct" style="white-space:nowrap;font-weight:600">${fmt(v)}</span></div>`).join('')}` : '<p class="meta" style="margin-top:18px">Todavía no hay nada contratado.</p>'}
  <h2 style="margin-top:22px">Pagos por proveedor</h2><p class="meta" style="margin-top:-6px">Marca un proveedor como pagado o apunta lo que vas pagando: verás lo que falta por pagar de cada uno.</p>
  ${pagos.length ? `<div class="pays">${pagos.map(([v, i]) => {
      const imp = +v[3] || 0,
        pd = Math.min(+v[4] || 0, imp),
        due = Math.max(0, imp - (+v[4] || 0)),
        off = !contratado(v), // ya se le pagó algo, pero no está contratado
        full = !off && imp > 0 && due === 0,
        st = off ? v[2] : full ? 'Pagado' : pd > 0 ? 'Pagado en parte' : imp ? 'Sin pagar' : 'Sin importe';
      return `<div class="pay ${full ? 'full' : ''} ${off ? 'off' : ''}"><div class="pay-i"><b>${esc(v[0])}</b><small>${esc(v[1])} · <span class="pst ${full ? 'ok' : pd > 0 ? 'part' : ''}">${st}</span></small></div><div class="pay-n"><div class="pay-bar"><i style="width:${imp ? Math.round(pd / imp * 100) : 0}%"></i></div><span>Pagado <b>${fmt(pd)}</b> de ${fmt(imp)}</span><span class="pay-due">${full || off ? 'Nada pendiente' : 'Falta por pagar <b>' + fmt(due) + '</b>'}</span></div><div class="pay-a">${imp && !full && !off ? `<button class="edbtn" data-vpay="${i}">+ Pago</button>` : ''}${imp && !off ? `<button class="paidbtn ${full ? 'on' : ''}" data-vpaid="${i}" aria-pressed="${full}">${full ? '✓ Pagado' : 'Pagado'}</button>` : ''}<button class="ed" data-edit="vendor:${i}" aria-label="Editar ${esc(v[0])}">${ED}</button></div></div>`;
    }).join('')}</div>` : '<p class="meta">Cuando contrates a un proveedor, aquí podrás apuntar sus pagos.</p>'}<p class="meta" style="margin-bottom:0">Para indicar si hay presupuesto o cambiar la cantidad, pulsa Editar arriba.</p></section>`;
  }
  if (S.tab === 'Cronograma') {
    h += `<section class="card"><h2>Cronograma del día</h2>${e.sched.length ? '' : '<p class="meta">Todavía no hay momentos del día.</p>'}<ul class="sched">${e.sched.map((s, i) => `<li style="grid-template-columns:72px minmax(0,1fr) auto"><b>${esc(s[0])}</b><span>${esc(s[1])}</span><button class="ed" data-edit="sched:${i}" aria-label="Editar">${ED}</button></li>`).join('')}</ul>
  <form class="add" id="addSched"><input id="sTime" type="time" required style="flex:0 1 130px"><input id="sItem" placeholder="Qué pasa" required><button class="btn">Añadir</button></form></section>`;
  }
  if (S.tab === 'Temática' && rank() < 1) {
    h += lockCard('Individual', 'Moodboards y temática');
  } else if (S.tab === 'Temática') {
    h += `<section class="card"><h2>Temática</h2>${e.tema ? `<div class="bocadillo show" style="margin:0 0 16px"><b>${esc(e.tema)}</b></div>` : `<p class="meta" style="margin-top:-4px">Este evento no tiene temática. <button class="back" data-edit="event:0" style="display:inline;color:var(--lav);margin:0">Añadir una</button></p>`}<label class="drop" data-drop="insp"><input type="file" id="fInsp" multiple accept="image/*,application/pdf">Sube o arrastra aquí moodboards, planos, fotos o PDFs de la temática</label>
  ${e.insp.length ? `<div class="mood">${e.insp.map((f, i) => `<button class="tile" data-prev="insp:${i}">${f.kind === 'img' ? `<img src="${esc(f.data)}" alt="">` : '<div class="pdf">PDF</div>'}<div class="cap"><span>${esc(f.name)}</span></div></button>`).join('')}</div>` : '<p class="meta">Aún no hay nada. Empieza subiendo una imagen.</p>'}</section>`;
  }
  if (S.tab === 'Documentos') {
    const cats = ['Todos', 'Factura', 'Contrato', 'Presupuesto', 'Seguro', 'Otro'];
    const list = e.docs.map((f, i) => ({
      f,
      i
    })).filter(x => S.docF === 'Todos' || x.f.cat === S.docF);
    const fact = e.docs.filter(f => f.cat === 'Factura').reduce((n, f) => n + (+f.amount || 0), 0);
    h += `<section class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px"><h2 style="margin:0">Documentación</h2>${e.docs.length ? `<button class="edbtn" data-share="all">${SH} Compartir todo</button>` : ''}</div><label class="drop" data-drop="docs"><input type="file" id="fDocs" multiple>Sube facturas, contratos, presupuestos o cualquier archivo</label>
  <div class="filters" style="margin:0 0 8px">${cats.map(c => `<button class="chip ${c === S.docF ? 'on' : ''}" data-docf="${c}">${c}</button>`).join('')}</div>
  ${list.length ? list.map(({
      f,
      i
    }) => `<div class="doc"><button class="ic" data-prev="docs:${i}" style="border:0;cursor:pointer">${esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase())}</button><div><b style="font-weight:500">${esc(f.name)}</b><small>${esc(f.cat)} · ${fdate(f.date)} · ${kb(f.size || 0)}${f.amount ? ' · ' + fmt(+f.amount) : ''}${f.data ? '' : ' · ejemplo'}</small></div><button class="ed" data-share="${i}" aria-label="Compartir documento">${SH}</button><button class="ed" data-edit="doc:${i}" aria-label="Editar documento">${ED}</button></div>`).join('') : '<p class="meta">No hay documentos en esta categoría.</p>'}
  ${fact ? `<p class="meta" style="margin-bottom:0">Total en facturas: <b>${fmt(fact)}</b></p>` : ''}</section>`;
  }
  if (S.storeFail) h += `<p class="note" style="color:var(--terra)">Este navegador no tiene sitio para guardar más archivos. Lo que has subido se verá hasta que cierres la página.</p>`;
  return h;
}

// --------- edición genérica ---------

