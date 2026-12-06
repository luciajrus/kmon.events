// Página Checklist: tareas de todos los eventos con filtros.
import { COL, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { evCol } from '../lib/domain.js';
import { d, days, esc, fdate } from '../lib/format.js';
import { S } from '../state/store.js';

export function pCheck() {
  const evs = ['Todos', ...EVENTS.map(e => e.name)],
    fs = ['Pendientes', 'Vencidas', 'Hechas', 'Todas'];
  const ok = t => S.ckF === 'Todas' || (S.ckF === 'Hechas' ? t[3] : S.ckF === 'Vencidas' ? !t[3] && d(t[2]) < TODAY : !t[3]);
  let tot = 0,
    done = 0;
  EVENTS.forEach(e => e.tasks.forEach(t => {
    tot++;
    if (t[3]) done++;
  }));
  const groups = EVENTS.map((e, i) => ({
    e,
    i
  })).filter(x => S.ckE === 'Todos' || x.e.name === S.ckE).sort((a, b) => d(a.e.date) - d(b.e.date)).map(({
    e,
    i
  }) => {
    const ts = e.tasks.map((t, k) => ({
      t,
      k
    })).filter(x => ok(x.t)).sort((a, b) => a.t[2].localeCompare(b.t[2]));
    if (!ts.length) return '';
    return `<div class="grp card"><h3><i style="background:${evCol(e)}"></i>${esc(e.name)}<small class="meta" style="font-family:Inter;font-size:13px;font-weight:400">${fdate(e.date)}</small></h3>${ts.map(({
      t,
      k
    }) => {
      const l = days(d(t[2]), TODAY);
      const tag = t[3] ? '<span class="tag ok">Hecho</span>' : l < 0 ? '<span class="tag late">Vencida</span>' : `<span class="tag">${fdate(t[2])}</span>`;
      return `<label class="row ${t[3] ? 'done' : ''}"><input type="checkbox" data-gtask="${i}-${k}" ${t[3] ? 'checked' : ''}><span class="t">${esc(t[0])} <small class="meta">· ${t[1]}</small></span>${tag}</label>`;
    }).join('')}</div>`;
  }).join('');
  return `<h1>Checklist</h1><p class="meta" style="margin:0">Todas las tareas de todos tus eventos. ${done} de ${tot} hechas.</p>
 <div class="bar" style="margin-top:12px;height:10px"><i style="width:${tot ? Math.round(done / tot * 100) : 0}%;background:var(--lav)"></i></div>
 <div class="filters">${fs.map(f => `<button class="chip ${f === S.ckF ? 'on' : ''}" data-ckf="${f}">${f}</button>`).join('')}</div>
 <div class="filters">${evs.map(f => `<button class="chip ${f === S.ckE ? 'on' : ''}" data-cke="${esc(f)}">${esc(f)}</button>`).join('')}</div>
 ${groups || '<p class="card" style="margin-top:18px">No hay tareas con este filtro.</p>'}`;
}

