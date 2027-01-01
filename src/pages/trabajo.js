// Página Zona de trabajo: tablero de tareas, chat, documentos compartidos y equipo.
import { ED } from '../components/icons.js';
import { av, lockCard } from '../components/ui.js';
import { COL, STS, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { evCol, rank, stOf, who } from '../lib/domain.js';
import { d, esc, fdate } from '../lib/format.js';
import { S } from '../state/store.js';
import { signedIn } from '../services/account.js';
import { colabBanner } from './colabora.js';

// Estado de la invitación al equipo de cada colaborador (ver services/equipo.js).
function invState(c) {
  if (!c.mail) return '';
  const i = c.inv;
  if (i && i.estado === 'unido') return `<p class="invst ok"><span aria-hidden="true">✓</span> Se ha unido al equipo</p>`;
  if (i && i.estado === 'pendiente') return `<p class="invst"><span>${i.enviado ? 'Invitación enviada el ' + new Date(i.enviado).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : 'Invitación pendiente'}</span><button class="invbtn" data-winv="${c.id}">Reenviar</button></p>`;
  return `<p class="invst"><span>Aún no tiene la invitación</span><button class="invbtn" data-winv="${c.id}">Enviar invitación</button></p>`;
}

// Con quién del equipo se comparte cada evento (services/compartir.js). Quien lo recibe lo ve y lo edita.
function shareCard() {
  const mine = EVENTS.map((e, i) => ({ e, i })).filter(x => !x.e._shared);
  const first = n => esc(String(n || '').split(' ')[0]);
  let h = `<section class="card evshare"><h2>Eventos compartidos</h2><p class="meta" style="margin-top:-6px">Toca una cara para compartir el evento con esa persona. Lo verá en su cuenta y podrá editarlo; solo tú puedes eliminarlo o dejar de compartirlo.</p>`;
  if (S.shareErr) h += `<p class="notebox" style="margin:0 0 12px">Los eventos compartidos se activarán en cuanto se termine de configurar la base de datos.</p>`;
  if (!S.TEAM.length) return h + `<p class="meta" style="margin:0">Añade primero a alguien a tu equipo.</p></section>`;
  if (!mine.length) return h + `<p class="meta" style="margin:0">Todavía no tienes eventos.</p></section>`;
  h += mine.map(({ e, i }) => {
    const sh = (e.share || []).map(id => who(id)).filter(Boolean),
      wait = sh.filter(c => !(c.inv && c.inv.estado === 'unido'));
    const txt = sh.length ? 'Compartido con ' + sh.map(c => first(c.n)).join(', ') + (wait.length ? ` · ${wait.map(c => first(c.n)).join(', ')} lo ${wait.length > 1 ? 'verán' : 'verá'} cuando se una${wait.length > 1 ? 'n' : ''}` : '') : 'Solo tú';
    return `<div class="evsh"><i style="background:${evCol(e)}"></i><div class="evsh-t"><b>${esc(e.name)}</b><small>${fdate(e.date)} · ${txt}</small></div><div class="shr">${S.TEAM.map(c => `<button class="avt ${(e.share || []).includes(c.id) ? 'on' : ''}" data-evshare="${i}|${c.id}" aria-pressed="${(e.share || []).includes(c.id)}" aria-label="Compartir ${esc(e.name)} con ${esc(c.n)}">${av(c.id)}</button>`).join('')}</div></div>`;
  }).join('');
  return h + `</section>`;
}

export function pWork() {
  if (rank() < 2) return `<h1>Zona de trabajo</h1>` + colabBanner() + lockCard('Professional', 'Trabaja en equipo: asigna tareas, chatea y comparte documentos');
  const tabs = ['Tareas', 'Chat', 'Documentos', 'Equipo'];
  let h = `<h1>Zona de trabajo</h1><p class="meta" style="margin:0">Tu equipo, quién hace qué y cómo va cada tarea.</p>${colabBanner()}
 <div class="team-strip">${S.TEAM.map(c => av(c.id, 1)).join('')}<button class="av big addav" data-wadd="1" aria-label="Añadir colaborador">+</button></div>
 <div class="seg">${tabs.map(t => `<button class="${t === S.wTab ? 'on' : ''}" data-wtab="${t}">${t}</button>`).join('')}</div>`;
  const all = [];
  EVENTS.forEach((e, ei) => e.tasks.forEach((t, k) => all.push({
    e,
    ei,
    t,
    k
  })));
  if (S.wTab === 'Tareas') {
    const list = all.filter(x => S.wWho === 'Todos' || (S.wWho === 'Sin asignar' ? !who(x.t[4]) : x.t[4] === S.wWho));
    h += `<div class="filters" style="margin:0 0 14px">${['Todos', ...S.TEAM.map(c => c.id), 'Sin asignar'].map(f => `<button class="chip ${f === S.wWho ? 'on' : ''}" data-wwho="${f}">${f === 'Todos' || f === 'Sin asignar' ? f : esc(who(f).n.split(' ')[0])}</button>`).join('')}</div>
  <div class="board" data-tour="trabajo">${STS.map(st => {
      const col = list.filter(x => stOf(x.t) === st).sort((a, b) => a.t[2].localeCompare(b.t[2]));
      return `<section class="col"><h3>${st} <span class="meta">${col.length}</span></h3>${col.slice(0, st === 'Hecha' ? 8 : 40).map(({
        e,
        ei,
        t,
        k
      }) => {
        const late = !t[3] && d(t[2]) < TODAY;
        return `<div class="tk ${late ? 'late' : ''}"><div class="tkh"><b>${esc(t[0])}</b>${av(t[4])}</div><small><i style="background:${evCol(e)}"></i>${esc(e.name)} · ${late ? 'vencida' : fdate(t[2])}</small><div class="tkf"><select data-wassign="${ei}-${k}" aria-label="Responsable"><option value="">Sin asignar</option>${S.TEAM.map(c => `<option value="${c.id}" ${c.id === t[4] ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select><select data-wst="${ei}-${k}" aria-label="Estado">${STS.map(x => `<option ${x === st ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>`;
      }).join('')}${st === 'Hecha' && col.length > 8 ? `<p class="meta">y ${col.length - 8} más</p>` : ''}</section>`;
    }).join('')}</div>`;
  }
  if (S.wTab === 'Equipo') {
    h += `<div class="evgrid" style="margin-top:0">${S.TEAM.map(c => {
      const mine = all.filter(x => x.t[4] === c.id),
        dn = mine.filter(x => x.t[3]).length,
        cur_ = mine.filter(x => stOf(x.t) === 'En curso').length,
        lt = mine.filter(x => !x.t[3] && d(x.t[2]) < TODAY).length;
      return `<div class="card mate"><div style="display:flex;gap:12px;align-items:center">${av(c.id, 1)}<div style="flex:1"><b style="font-family:"Cormorant Garamond",serif;font-size:19px">${esc(c.n)}</b><small class="meta" style="display:block">${esc(c.rol || 'Colaborador')}</small></div><button class="ed" data-wedit="${c.id}" aria-label="Editar">${ED}</button></div><p class="meta" style="margin:10px 0 6px;font-size:14px;overflow-wrap:anywhere">${esc(c.mail || 'Sin email')}</p>${invState(c)}<div class="bar"><i style="width:${mine.length ? Math.round(dn / mine.length * 100) : 0}%"></i></div><p style="margin:8px 0 0;font-size:14px">${mine.length} tareas · ${cur_} en curso · ${dn} hechas${lt ? ` · <b style="color:var(--terra)">${lt} vencidas</b>` : ''}</p><button class="btn ghost" style="margin-top:12px" data-wwho="${c.id}" data-wtab="Tareas">Ver sus tareas</button></div>`;
    }).join('')}
  <button class="card mate addmate" data-wadd="1"><b>+ Añadir colaborador</b><small class="meta">Nombre, rol y email. Le llegará la invitación por correo</small></button></div>${shareCard()}`;
  }
  if (S.wTab === 'Chat') {
    const chs = ['general', ...EVENTS.map(e => e.name)],
      msgs = S.CHAT.filter(m => m.ch === S.wCh);
    h += `<div class="filters" style="margin:0 0 12px">${chs.map(c => `<button class="chip ${c === S.wCh ? 'on' : ''}" data-wch="${esc(c)}">${c === 'general' ? '# General' : '# ' + esc(c)}</button>`).join('')}</div>
  <section class="card chat"><div class="msgs" id="msgs">${msgs.length ? msgs.map(m => {
      const me = m.from === 'yo',
        c = who(m.from);
      return `<div class="msg ${me ? 'me' : ''}">${me ? '' : av(m.from)}<div class="bb">${me ? '' : `<b>${esc(c ? c.n.split(' ')[0] : 'Alguien')}</b>`}<p>${esc(m.txt)}</p><small>${new Date(m.ts).toLocaleString('es-ES', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      })}</small></div></div>`;
    }).join('') : '<p class="meta" style="text-align:center">Aún no hay mensajes en este canal.</p>'}</div>
  <form class="add" id="chatForm" style="margin-top:12px"><input id="chatIn" placeholder="Escribe un mensaje al equipo" autocomplete="off" required><button class="btn">Enviar</button></form></section>`;
  }
  if (S.wTab === 'Documentos') {
    const docs = [];
    EVENTS.forEach((e, ei) => e.docs.forEach((f, k) => docs.push({
      e,
      ei,
      f,
      k
    })));
    h += `<p class="meta" style="margin:0 0 10px">Toca una cara para compartir o dejar de compartir el documento con esa persona.</p><section class="card">${docs.length ? docs.map(({
      e,
      ei,
      f,
      k
    }) => `<div class="doc" style="grid-template-columns:40px minmax(0,1fr) auto"><span class="ic">${esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase())}</span><div><b style="font-weight:500">${esc(f.name)}</b><small>${esc(e.name)} · ${esc(f.cat)} · ${(f.shared || []).length ? 'compartido con ' + (f.shared || []).map(id => who(id)?.n.split(' ')[0]).filter(Boolean).join(', ') : 'solo tú'}</small></div><div class="shr">${S.TEAM.map(c => `<button class="avt ${(f.shared || []).includes(c.id) ? 'on' : ''}" data-wshare="${ei}-${k}-${c.id}" aria-label="Compartir con ${esc(c.n)}">${av(c.id)}</button>`).join('')}</div></div>`).join('') : '<p class="meta">No hay documentos todavía. Súbelos desde cada evento.</p>'}</section>`;
  }
  h += `<div class="notebox">${signedIn() ? 'Cada persona que añades con su email recibe una invitación para unirse a tu equipo con su cuenta. Después, en Eventos compartidos eliges qué eventos ve y edita cada una. El chat en directo llegará más adelante.' : 'Prototipo: el equipo y el chat se guardan solo en este navegador. En la app real cada colaborador entrará con su cuenta, verá lo que le asignas y el chat será en directo.'}</div>`;
  return h;
}

