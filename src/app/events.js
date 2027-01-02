// Gestión centralizada de clics, cambios y formularios de toda la app.
import { menu, render } from './router.js';
import { edit, openEdit } from '../components/editDialog.js';
import { preview } from '../components/previewDialog.js';
import { openShare, shareAct } from '../components/shareDialog.js';
import { AREAS, PAL, TODAY } from '../config/constants.js';
import { EVENTS } from '../data/seed.js';
import { NO_HECHA, PL, analyse, applyRsvp, marcar, defMsg, idOf, invLink, slugOf, who } from '../lib/domain.js';
import { sendRsvp } from '../services/invitaciones.js';
import { openPhotoEditor } from '../components/photoEditor.js';
import { fdate, fmt, iso, slugify } from '../lib/format.js';
import { addFiles, shrink } from '../services/files.js';
import { save, saveTeam, saveUser } from '../services/persistence.js';
import { uninvite } from '../services/equipo.js';
import { sendTeamInvite } from '../components/teamInviteDialog.js';
import { flush, saveAccountProfile, signedIn } from '../services/account.js';
import { deleteAccount, signOut, startTrial } from '../services/auth.js';
import { S } from '../state/store.js';
import { confirmDlg } from '../components/confirmDialog.js';
import { openExport } from '../components/summaryDialog.js';
import { openImport } from '../components/importDialog.js';
import { openGuestExport } from '../components/guestExport.js';
import { closeCardMenu, openCardMenu, toast } from './gestures.js';

export const val = id => document.getElementById(id).value.trim();

// Vuelve a pintar sin perder lo escrito en el buscador de invitados.
function renderKeepSearch() {
  const q = document.getElementById('gq')?.value || '';
  render();
  const g = document.getElementById('gq');
  if (g && q) {
    g.value = q;
    g.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function selCount() {
  const n = S.gSel ? S.gSel.set.size : 0;
  const l = document.getElementById('selN');
  if (l) l.textContent = n + (n === 1 ? ' seleccionado' : ' seleccionados');
  const d = document.querySelector('[data-gseldel]');
  if (d) d.disabled = !n;
}

export function init() {
  document.addEventListener('input', ev => {
    if (ev.target.id === 'invSlug') {
      const l = document.getElementById('linkTxt');
      if (l) l.textContent = invLink(EVENTS[S.cur], slugify(ev.target.value));
    }
    if (ev.target.id === 'gq') {
      const q = ev.target.value.trim().toLowerCase();
      document.querySelectorAll('[data-q]').forEach(el => el.hidden = !!q && !el.dataset.q.includes(q));
    }
  });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-page],[data-ev],[data-tab],[data-go],[data-filter],[data-cal],[data-day],[data-cview],[data-scroll],[data-mode],[data-ckf],[data-cke],[data-edit],[data-prev],[data-gmode],[data-docf],[data-guestview],[data-backapp],[data-yn],[data-copy],[data-nocover],[data-phedit],[data-share],[data-sact],[data-wtab],[data-wwho],[data-wch],[data-wadd],[data-wedit],[data-winv],[data-evshare],[data-wshare],[data-plan],[data-uedit],[data-scrollplans],[data-acct],[data-trial],[data-udel],[data-logout],[data-newev],[data-export],[data-evmore],[data-evdel],[data-caladd],[data-vpay],[data-vpaid],[data-gxopen],[data-gselon],[data-gselall],[data-gseldel],[data-gseloff],[data-cena],[data-cenaev],[data-cierretodo]');
    if (b && b.dataset.newev) {
      document.getElementById('newBtn').click();
      return;
    }
    if (!b) return;
    if (b.dataset.export) {
      openExport();
      return;
    }
    if (b.dataset.evmore) {
      const w = b.closest('.evw');
      if (w.classList.contains('menuon')) closeCardMenu();
      else openCardMenu(w);
      return;
    }
    if (b.dataset.evdel) {
      const i = +b.dataset.evdel,
        e = EVENTS[i];
      closeCardMenu();
      if (!e) return;
      if (e._shared) return toast('Solo ' + e._shared.quien + ' puede eliminar este evento');
      confirmDlg('¿Eliminar «' + e.name + '»?', 'Se borrará el evento con sus tareas, invitados, proveedores y documentos.', 'Eliminar evento', () => {
        EVENTS.splice(i, 1);
        if (S.cur >= EVENTS.length) S.cur = 0;
        save();
        render();
        toast('Evento eliminado', () => {
          EVENTS.splice(i, 0, e);
          save();
          render();
        });
      });
      return;
    }
    if (b.dataset.caladd) {
      // Crear una tarea desde el calendario, con la fecha del día elegido.
      const opts = EVENTS.map(e => EVENTS.filter(x => x.name === e.name).length > 1 ? e.name + ' · ' + fdate(e.date) : e.name),
        near = EVENTS.map((e, i) => ({ e, i })).filter(x => x.e.date >= b.dataset.caladd).sort((x, y) => x.e.date.localeCompare(y.e.date))[0];
      openEdit('Nueva tarea', [{
        l: 'Tarea',
        v: '',
        req: 1
      }, {
        l: 'Evento',
        v: opts[near ? near.i : 0],
        o: opts
      }, {
        l: 'Área',
        v: 'Logística',
        o: AREAS
      }, {
        l: 'Fecha',
        v: b.dataset.caladd,
        t: 'date',
        req: 1
      }, {
        l: 'Responsable',
        v: 'Sin asignar',
        o: ['Sin asignar', ...[...new Set([...S.TEAM, ...EVENTS.flatMap(x => x._shared ? x._shared.team : [])].map(c => c.n))]]
      }], v => {
        const e = EVENTS[Math.max(0, opts.indexOf(v[1]))];
        e.tasks.push([v[0], v[2], v[3], 0, idOf(v[4], e), 'Pendiente']);
        S.selDay = v[3];
        S.calY = +v[3].slice(0, 4);
        S.calM = +v[3].slice(5, 7) - 1;
      }, null);
      document.querySelector('#edForm .btn').textContent = 'Crear tarea';
      return;
    }
    if (b.dataset.cierretodo) {
      // Evento ya celebrado: todas las tareas sin cerrar pasan a hechas, con Deshacer.
      const T = analyse(EVENTS[S.cur]).cerrar.map(k => EVENTS[S.cur].tasks[k]),
        st = T.map(t => t[5]);
      T.forEach(t => (marcar(t, 1), t[5] = 'Hecha'));
      save();
      render();
      toast(T.length + ' tareas hechas', () => {
        T.forEach((t, i) => (t[3] = 0, t[5] = st[i]));
        save();
        render();
      });
      return;
    }
    if (b.dataset.vpaid) {
      // Botón "Pagado": marca el proveedor como pagado entero, o lo desmarca volviendo a lo que había antes.
      const v = EVENTS[S.cur].vendors[+b.dataset.vpaid],
        full = +v[3] > 0 && +v[4] >= +v[3];
      if (full) {
        v[4] = Math.min(+v[5] || 0, +v[3]);
        v[5] = null; // v[6] son los datos de contacto: no recortar la lista
      } else {
        v[5] = +v[4] || 0;
        v[4] = +v[3];
      }
      save();
      render();
      return;
    }
    if (b.dataset.vpay) {
      const i = +b.dataset.vpay,
        v = EVENTS[S.cur].vendors[i],
        due = Math.max(0, +v[3] - (+v[4] || 0));
      openEdit('Apuntar pago · ' + v[0], [{
        l: 'Cantidad pagada ahora (€)',
        v: '',
        t: 'number',
        req: 1,
        hint: 'Llevas pagado ' + fmt(+v[4] || 0) + ' de ' + fmt(+v[3]) + '. Falta por pagar ' + fmt(due) + '.'
      }], r => {
        const n = Math.max(0, r[0]);
        if (!n) return;
        v[4] = Math.min(+v[3], (+v[4] || 0) + n);
        v[5] = null;
      }, null);
      document.querySelector('#edForm .btn').textContent = 'Apuntar pago';
      const inp = document.getElementById('ef0');
      inp.min = '0';
      inp.step = '0.01';
      inp.max = String(due);
      inp.placeholder = 'p. ej. ' + Math.round(due / 2);
      return;
    }
    if (b.dataset.acct) {
      S.acctView = b.dataset.acct;
      S.page = 'cuenta';
      menu(false);
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (b.dataset.logout) {
      b.disabled = true;
      flush().finally(() => signOut().finally(() => location.reload()));
      return;
    }
    if (b.dataset.trial && signedIn() && !S.USER.trialUsed) {
      // Con cuenta, la base de datos comprueba que este correo no haya usado ya la prueba.
      const plan = b.dataset.trial;
      b.disabled = true;
      startTrial(plan).then(r => {
        if (!r || !r.ok) {
          S.USER.trialUsed = r ? { plan: r.plan, date: r.date } : S.USER.trialUsed;
          S.flash = 'Ya has usado tu prueba gratis con este correo.';
          render();
          return;
        }
        const u = new Date(TODAY);
        u.setDate(u.getDate() + 7);
        S.USER.trialUsed = { plan, date: r.date || iso(TODAY) };
        S.USER.trial = { plan, until: iso(u) };
        S.USER.plan = plan;
        saveUser();
        S.acctView = 'main';
        S.flash = 'Empieza tu semana gratis de ' + PL().n + '. Dura hasta el ' + fdate(S.USER.trial.until) + '.';
        render();
        window.scrollTo(0, 0);
      }).catch(() => {
        S.flash = 'No se ha podido empezar la prueba. Inténtalo de nuevo en unos minutos.';
        render();
      });
      return;
    }
    if (b.dataset.trial) {
      if (S.USER.trialUsed) {
        S.flash = 'Ya has usado tu prueba gratis con este correo.';
        render();
        return;
      }
      const u = new Date(TODAY);
      u.setDate(u.getDate() + 7);
      S.USER.trialUsed = {
        plan: b.dataset.trial,
        date: iso(TODAY)
      };
      S.USER.trial = {
        plan: b.dataset.trial,
        until: iso(u)
      };
      S.USER.plan = b.dataset.trial;
      saveUser();
      S.acctView = 'main';
      S.flash = 'Empieza tu semana gratis de ' + PL().n + '. Dura hasta el ' + fdate(S.USER.trial.until) + '.';
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (b.dataset.udel && signedIn()) {
      openEdit('Eliminar cuenta', [{
        l: 'Correo de la cuenta',
        v: S.USER.mail,
        ro: 1,
        hint: 'Se borrarán tu cuenta y todos tus eventos, y no se podrán recuperar. El correo queda registrado: al volver a registrarte con él no tendrás otra prueba gratis.'
      }], () => {
        deleteAccount().then(() => location.reload()).catch(x => {
          S.flash = x.message || 'No se ha podido eliminar la cuenta.';
          render();
        });
      }, null);
      document.querySelector('#edForm .btn').textContent = 'Eliminar mi cuenta';
      return;
    }
    if (b.dataset.udel) {
      openEdit('Eliminar cuenta', [{
        l: 'Correo de la cuenta',
        v: S.USER.mail,
        ro: 1,
        hint: 'Si eliminas la cuenta, este correo queda registrado. Al volver a registrarte con él no tendrás otra prueba gratis.'
      }], () => {}, null);
      document.querySelector('#edForm .btn').textContent = 'Entendido';
      return;
    }
    if (b.dataset.plan) {
      S.USER.plan = b.dataset.plan;
      S.USER.trial = null;
      saveUser();
      S.acctView = 'main';
      S.flash = 'Listo, ahora tienes el plan ' + PL().n + '.';
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (b.dataset.uedit) {
      openEdit('Datos de la cuenta', [{
        l: 'Nombre',
        v: S.USER.n,
        req: 1
      }, {
        l: 'Empresa o marca',
        v: S.USER.empresa
      }, {
        l: 'Correo de registro',
        v: S.USER.mail,
        ro: 1,
        hint: 'No se puede cambiar: la cuenta queda asociada a este correo.'
      }], v => {
        [S.USER.n, S.USER.empresa] = v;
        saveUser();
        saveAccountProfile();
      }, null);
      return;
    }
    if (b.dataset.scrollplans) {
      S.page = 'cuenta';
      S.acctView = 'planes';
      menu(false);
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (b.dataset.wtab) S.wTab = b.dataset.wtab;
    if (b.dataset.wwho) S.wWho = b.dataset.wwho;
    if (b.dataset.wch) S.wCh = b.dataset.wch;
    if (b.dataset.wadd) {
      openEdit('Añadir colaborador', [{
        l: 'Nombre y apellidos',
        v: '',
        req: 1
      }, {
        l: 'Rol',
        v: ''
      }, {
        l: 'Email',
        v: '',
        t: 'email'
      }], v => {
        S.TEAM.push({
          id: 'c' + Date.now().toString(36),
          n: v[0],
          rol: v[1],
          mail: v[2],
          c: PAL.find(x => !S.TEAM.some(m => m.c === x)) || PAL[S.TEAM.length % PAL.length]
        });
        saveTeam();
        // Si tiene email, le llega la invitación al equipo (services/equipo.js).
        const nc = S.TEAM[S.TEAM.length - 1];
        if (nc.mail) setTimeout(() => sendTeamInvite(nc), 0);
      }, null);
      return;
    }
    if (b.dataset.wedit) {
      const c = who(b.dataset.wedit);
      openEdit('Editar colaborador', [{
        l: 'Nombre y apellidos',
        v: c.n,
        req: 1
      }, {
        l: 'Rol',
        v: c.rol
      }, {
        l: 'Email',
        v: c.mail,
        t: 'email'
      }], v => {
        const before = (c.mail || '').toLowerCase();
        [c.n, c.rol, c.mail] = v;
        saveTeam();
        // Si se corrige el email de alguien invitado que aún no se ha unido, la invitación va al correo nuevo.
        if (c.inv && c.inv.estado !== 'unido' && (c.mail || '').toLowerCase() !== before) {
          if (c.mail) setTimeout(() => sendTeamInvite(c), 0);
          else {
            uninvite(c.id);
            delete c.inv;
            saveTeam();
          }
        }
      }, () => {
        if (c.inv) uninvite(c.id);
        S.TEAM = S.TEAM.filter(x => x !== c);
        EVENTS.forEach(e => {
          e.tasks.forEach(t => {
            if (t[4] === c.id) t[4] = '';
          });
          e.docs.forEach(f => {
            if (f.shared) f.shared = f.shared.filter(x => x !== c.id);
          });
          if (e.share) e.share = e.share.filter(x => x !== c.id);
        });
        saveTeam();
      });
      return;
    }
    if (b.dataset.evshare) {
      // Compartir un evento con una persona del equipo (o dejar de compartirlo).
      const [ei, id] = b.dataset.evshare.split('|');
      const e = EVENTS[+ei];
      if (!e || e._shared) return;
      e.share = e.share || [];
      e.share = e.share.includes(id) ? e.share.filter(x => x !== id) : [...e.share, id];
      save();
      render();
      return;
    }
    if (b.dataset.winv) {
      sendTeamInvite(who(b.dataset.winv));
      return;
    }
    if (b.dataset.wshare) {
      const [ei, k, id] = b.dataset.wshare.split('-');
      const f = EVENTS[+ei].docs[+k];
      f.shared = f.shared || [];
      f.shared = f.shared.includes(id) ? f.shared.filter(x => x !== id) : [...f.shared, id];
      save();
    }
    if (b.dataset.phedit) {
      openPhotoEditor(S.cur, null, render);
      return;
    }
    if (b.dataset.nocover) {
      ['invImg', 'invImgSrc', 'invFmt', 'invCrop'].forEach(k => delete EVENTS[S.cur][k]);
      save();
    }
    if (b.dataset.share) {
      openShare(b.dataset.share);
      return;
    }
    if (b.dataset.sact) {
      shareAct(b.dataset.sact, b);
      return;
    }
    if (b.dataset.copy) {
      const E = EVENTS[S.cur],
        l = (E.invMsg || defMsg(E)) + '\n\n' + invLink(E); // el mensaje completo con el enlace, listo para pegar
      (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => {
        b.textContent = '¡Copiado!';
      }, () => {
        b.textContent = 'Selecciona y copia el enlace';
      });
      return;
    }
    if (b.dataset.gxopen) {
      openGuestExport();
      return;
    }
    // Seleccionar varios invitados para eliminarlos de una vez.
    if (b.dataset.gselon) {
      S.gSel = { ev: S.cur, set: new Set() };
      renderKeepSearch();
      return;
    }
    if (b.dataset.gseloff) {
      S.gSel = null;
      renderKeepSearch();
      return;
    }
    if (b.dataset.gselall && S.gSel) {
      const boxes = [...document.querySelectorAll('[data-gpick]')].filter(x => !x.closest('[data-q]')?.hidden);
      const all = boxes.every(x => x.checked);
      boxes.forEach(x => {
        x.checked = !all;
        x.closest('.gpick').classList.toggle('on', !all);
        S.gSel.set[all ? 'delete' : 'add'](+x.dataset.gpick);
      });
      b.textContent = all ? 'Seleccionar todos' : 'Quitar selección';
      selCount();
      return;
    }
    if (b.dataset.gseldel && S.gSel && S.gSel.set.size) {
      const E = EVENTS[S.cur], n = S.gSel.set.size;
      confirmDlg(n === 1 ? 'Eliminar 1 invitado' : 'Eliminar ' + n + ' invitados', n === 1 ? 'Se quitará de la lista de este evento.' : 'Se quitarán de la lista de este evento.', 'Eliminar', () => {
        const before = E.gl.slice(), del = S.gSel.set;
        E.gl = E.gl.filter((g, i) => !del.has(i));
        S.gSel = null;
        save();
        render();
        toast(n === 1 ? '1 invitado eliminado' : n + ' invitados eliminados', () => {
          E.gl = before;
          save();
          render();
        });
      });
      return;
    }
    if (b.dataset.cenaev) {
      // ¿El evento incluye cena? Lo marcado en cada invitado se conserva aunque se quite y se vuelva a poner.
      EVENTS[S.cur].cena = +b.dataset.cenaev;
      save();
      renderKeepSearch();
      return;
    }
    if (b.dataset.cena) {
      const g = EVENTS[S.cur].gl[+b.dataset.cena];
      g.cena = g.cena === 0 ? 1 : 0;
      save();
      renderKeepSearch();
      document.querySelector('[data-cena="' + b.dataset.cena + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (b.dataset.guestview) {
      S.guestEv = +b.dataset.guestview;
      S.gv = {
        yn: 'Sí',
        done: null
      };
      S.page = 'guest';
      window.scrollTo(0, 0);
    }
    if (b.dataset.backapp) {
      S.page = 'detalle';
      S.tab = 'Invitados';
      S.gMode = 'inv';
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch (x) {}
    }
    if (b.dataset.yn) {
      const keep = ['rN', 'rA', 'rT', 'rM'].map(id => document.getElementById(id)?.value || '');
      S.gv.yn = b.dataset.yn;
      render();
      ['rN', 'rA', 'rT', 'rM'].forEach((id, k) => {
        const el = document.getElementById(id);
        if (el) el.value = keep[k];
      });
      return;
    }
    if (b.dataset.edit) {
      const [k, i] = b.dataset.edit.split(':');
      edit(k, +i);
      return;
    }
    if (b.dataset.prev) {
      const [k, i] = b.dataset.prev.split(':');
      preview(k, +i);
      return;
    }
    if (b.dataset.gmode) {
      S.gMode = b.dataset.gmode;
      S.gSel = null;
    }
    if (b.dataset.docf) S.docF = b.dataset.docf;
    if (b.dataset.scroll) {
      document.getElementById(b.dataset.scroll)?.scrollIntoView({
        behavior: 'smooth'
      });
      return;
    }
    if (b.dataset.page) {
      S.page = b.dataset.page;
      if (S.page === 'cuenta') S.acctView = 'main';
      menu(false);
      window.scrollTo(0, 0);
    }
    if (b.dataset.ev) {
      S.cur = +b.dataset.ev;
      S.page = 'detalle';
      S.tab = 'Resumen';
      window.scrollTo(0, 0);
    }
    if (b.dataset.tab) S.tab = b.dataset.tab;
    if (b.dataset.filter) S.filter = b.dataset.filter;
    if (b.dataset.cal && S.calView !== 'mes') {
      // Semana y Día: se mueve el día seleccionado (7 días o 1 día) y el mes le sigue.
      const x = new Date(S.selDay);
      x.setUTCDate(x.getUTCDate() + (+b.dataset.cal) * (S.calView === 'semana' ? 7 : 1));
      S.selDay = iso(x);
      S.calY = x.getUTCFullYear();
      S.calM = x.getUTCMonth();
    } else if (b.dataset.cal) {
      S.calM += +b.dataset.cal;
      if (S.calM < 0) {
        S.calM = 11;
        S.calY--;
      }
      if (S.calM > 11) {
        S.calM = 0;
        S.calY++;
      }
    }
    if (b.dataset.cview) S.calView = b.dataset.cview;
    if (b.dataset.day) {
      S.selDay = b.dataset.day;
      if (S.calView !== 'mes' || b.classList.contains('hoy')) {
        S.calY = +b.dataset.day.slice(0, 4);
        S.calM = +b.dataset.day.slice(5, 7) - 1;
      }
    }
    if (b.dataset.mode) S.calMode = b.dataset.mode;
    if (b.dataset.ckf) S.ckF = b.dataset.ckf;
    if (b.dataset.cke) S.ckE = b.dataset.cke;
    if (b.dataset.go) S.tab = {
      Lugar: 'Proveedores',
      Proveedores: 'Proveedores',
      Invitados: 'Invitados',
      Presupuesto: 'Presupuesto',
      Logística: 'Cronograma',
      Comunicación: 'Checklist'
    }[b.dataset.go];
    render();
  });
  document.addEventListener('change', ev => {
    const e = EVENTS[S.cur],
      t = ev.target;
    if (t.dataset.task) {
      marcar(e.tasks[+t.dataset.task], t.checked);
      save();
      render();
    }
    if (t.dataset.gtask) {
      const [a, k] = t.dataset.gtask.split('-').map(Number);
      marcar(EVENTS[a].tasks[k], t.checked);
      save();
      render();
    }
    if (t.dataset.cierre && t.value) {
      const T = e.tasks[+t.dataset.cierre];
      if (t.value === 'Para después') {
        render(); // si se cancela, la tarea sigue sin cerrar
        const x = new Date(TODAY);
        x.setUTCDate(x.getUTCDate() + 7);
        openEdit(T[0], [{ l: 'Nueva fecha', v: iso(x), t: 'date', req: 1 }], r => T[2] = r[0], null);
        document.getElementById('ef0').min = iso(TODAY);
        return;
      }
      const st = T[5];
      T[3] = 1;
      T[5] = t.value;
      save();
      render();
      toast(`«${T[0]}»: ${t.value === NO_HECHA ? 'no se hizo' : 'hecha'}`, () => {
        T[3] = 0;
        T[5] = st;
        save();
        render();
      });
      return;
    }
    if (t.dataset.wassign) {
      const [a, k] = t.dataset.wassign.split('-').map(Number);
      EVENTS[a].tasks[k][4] = t.value;
      save();
      render();
    }
    if (t.dataset.wst) {
      const [a, k] = t.dataset.wst.split('-').map(Number);
      const T = EVENTS[a].tasks[k];
      T[3] = t.value === 'Hecha' ? 1 : 0;
      T[5] = t.value;
      save();
      render();
    }
    if (t.id === 'invMsg') {
      e.invMsg = t.value.trim();
      save();
      render();
    }
    if (t.id === 'invLugar') {
      e.invLugar = +t.value;
      save();
      render();
    }
    if (t.dataset.invpide) {
      e.invPide = { ...e.invPide, [t.dataset.invpide]: +t.value };
      save();
      render();
      document.querySelector('[data-invpide="' + t.dataset.invpide + '"]')?.focus({ preventScroll: true });
    }
    if (t.id === 'invLim') {
      // Mientras se escribe el año (0002, 0020…) todavía no es una fecha buena.
      if (t.value && t.value < '2000') return;
      if (t.value > e.date) toast('No puede ser después del evento');
      e.invLim = t.value > e.date ? e.date : t.value;
      save();
      render();
    }
    if (t.id === 'invTitle') {
      e.invTitle = t.value.trim();
      save();
      render();
    }
    if (t.id === 'invSlug') {
      const v = slugify(t.value);
      e.slug = EVENTS.some((x, k) => k !== S.cur && slugOf(x) === v) ? v + '-' + (S.cur + 1) : v;
      save();
      render();
    }
    if (t.id === 'fCover' && t.files[0]) {
      const ei = S.cur;
      shrink(t.files[0]).then(u => {
        t.value = '';
        openPhotoEditor(ei, u, render); // al subirla, se abre el editor para encuadrarla
      });
    }
    if (t.dataset.rsvpsel) {
      const i = t.dataset.rsvpsel;
      e.gl[+i].rsvp = t.value;
      save();
      renderKeepSearch();
      document.querySelector('[data-rsvpsel="' + i + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.gpick && S.gSel) {
      S.gSel.set[t.checked ? 'add' : 'delete'](+t.dataset.gpick);
      t.closest('.gpick').classList.toggle('on', t.checked);
      selCount();
    }
    if (t.dataset.came) {
      e.gl[+t.dataset.came].vino = t.checked ? 1 : 0;
      save();
      const q = document.getElementById('gq')?.value || '';
      render();
      const g = document.getElementById('gq');
      if (g && q) {
        g.value = q;
        g.dispatchEvent(new Event('input', {
          bubbles: true
        }));
      }
    }
    if (t.id === 'fGuests' && t.files[0]) {
      const f = t.files[0];
      t.value = '';
      openImport(S.cur, f, render);
    }
    if (t.id === 'fInsp') addFiles('insp', [...t.files]);
    if (t.id === 'fDocs') addFiles('docs', [...t.files]);
  });
  document.addEventListener('submit', ev => {
    const f = ev.target.id,
      e = EVENTS[S.cur];
    if (f === 'newForm' || f === 'edForm' || f === 'briefForm' || f === 'reviewForm') return;
    if (f === 'chatForm') {
      ev.preventDefault();
      const v = val('chatIn');
      if (v) {
        const n = new Date();
        S.CHAT.push({
          ch: S.wCh,
          from: 'yo',
          txt: v,
          ts: iso(TODAY) + 'T' + n.toTimeString().slice(0, 5)
        });
        saveTeam();
      }
      render();
      const m = document.getElementById('msgs');
      if (m) m.scrollTop = m.scrollHeight;
      document.getElementById('chatIn')?.focus();
      return;
    }
    if (f === 'rsvpForm') {
      ev.preventDefault();
      const v = id => document.getElementById(id) ? val(id) : undefined; // lo que no se pide no está en el formulario
      const r = {
        rsvp: S.gv.yn,
        n: val('rN'),
        a: val('rA'),
        tel: v('rT'),
        mail: v('rM'),
        plus: S.gv.yn === 'Sí' ? v('rP') && +v('rP') : 0,
        menu: S.gv.yn === 'Sí' ? v('rD') : '',
        note: v('rX')
      };
      if (S.guestRemote) {
        sendRsvp(r);
        return;
      }
      applyRsvp(EVENTS[S.guestEv], r);
      S.gv.done = S.gv.yn;
      save();
      render();
      window.scrollTo(0, 0);
      return;
    }
    ev.preventDefault();
    if (f === 'addTask') e.tasks.push([val('tName'), val('tArea'), val('tDue'), 0]);
    if (f === 'addVendor') e.vendors.push([val('vName'), val('vCat'), val('vSt'), +val('vCost') || 0, 0]);
    if (f === 'addGuest' && !e._shared && e.gl.length >= PL().guests) {
      S.flash = 'Tu plan ' + PL().n + ' permite hasta ' + PL().guests + ' invitados por evento.';
      S.page = 'cuenta';
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (f === 'addGuest') e.gl.push({
      n: val('gN'),
      a: val('gA'),
      tel: val('gT'),
      mail: val('gM'),
      rsvp: 'Pendiente',
      menu: '',
      vino: 0
    });
    if (f === 'addSched') {
      e.sched.push([val('sTime'), val('sItem')]);
      e.sched.sort((a, b) => a[0].localeCompare(b[0]));
    }
    save();
    render();
  });
}
