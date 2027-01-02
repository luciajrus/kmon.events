// Punto de entrada: carga estilos, datos y conecta la interfaz.
// Con Supabase conectado, pide entrar o registrarse antes de abrir la app y carga los datos de esa cuenta.
import './styles/index.css';
import { init as init7 } from './components/newEventDialog.js';
import { init as init6 } from './app/router.js';
import { init as init5 } from './components/shareDialog.js';
import { init as init4 } from './app/events.js';
import { init as init3 } from './services/files.js';
import { init as init2 } from './components/previewDialog.js';
import { init as init1 } from './components/editDialog.js';
import { init as init0 } from './services/persistence.js';
import { init as init8 } from './app/gestures.js';
import { init as init9 } from './components/confirmDialog.js';
import { init as init10 } from './components/summaryDialog.js';
import { init as init11 } from './components/photoEditor.js';
import { init as init12 } from './components/importDialog.js';
import { init as init13 } from './components/guestExport.js';
import { init as initStp } from './components/stepper.js';
import { init as init14 } from './components/teamInviteDialog.js';
import { render } from './app/router.js';
import { EVENTS } from './data/seed.js';
import { slugOf } from './lib/domain.js';
import { S } from './state/store.js';
import { authEnabled, fromRecoveryLink } from './services/supabase.js';
import { getSession, onAuthChange } from './services/auth.js';
import { applyAccount, loadAccount } from './services/account.js';
import { hideAuth, init as initAuth, setInvite, showAuth } from './pages/acceso.js';
import { GUEST_PATH, loadGuest, startOrganizer } from './services/invitaciones.js';
import { acceptPending, loadMyTeams, readInvite, rememberInvite, startTeam, TEAM_PATH } from './services/equipo.js';
import { pull as pullShared, startSharing } from './services/compartir.js';
import { save } from './services/persistence.js';
import { showPortada } from './pages/portada.js';
import { shouldTour, startTour } from './components/tour.js';

let started = false;

function initUi() {
  if (!started) {
    started = true;
    init1(); // editDialog.js
    init2(); // previewDialog.js
    init3(); // files.js
    init4(); // events.js
    init5(); // shareDialog.js
    init6(); // router.js
    init7(); // newEventDialog.js
    init8(); // gestures.js
    init9(); // confirmDialog.js
    init10(); // summaryDialog.js
    init11(); // photoEditor.js
    init12(); // importDialog.js
    init13(); // guestExport.js
    initStp(); // stepper.js
    init14(render); // teamInviteDialog.js
  }
}

function startApp() {
  init0(); // persistence.js
  applyAccount();
  initUi();
  startOrganizer(render);
  startTeam(render);
  startSharing(render, save);
  {
    const hs = location.hash.slice(1);
    const hm = /^invitacion-(\d+)$/.exec(hs);
    const k = hm ? +hm[1] : EVENTS.findIndex(e => slugOf(e) === hs);
    if (hs && k >= 0 && EVENTS[k]) {
      S.guestEv = k;
      S.page = 'guest';
    }
  }
  render();
}

// Cuenta recién creada: recorrido por la web con un evento de ejemplo.
function welcome(msg) {
  if (!shouldTour()) return;
  if (msg) S.flash = msg; // se vuelve a enseñar al terminar el recorrido
  startTour();
}

async function enter(session) {
  showAuth('cargando');
  try {
    await loadAccount(session.user);
  } catch (e) {
    showAuth('entrar');
    return;
  }
  hideAuth();
  startApp();
  // Invitación al equipo de trabajo pendiente (abierta desde /equipo/<código>): se acepta al entrar.
  const r = await acceptPending(),
    msg = r ? r.ok ? 'Ya formas parte del equipo de ' + r.quien + '.' : r.error : '';
  if (r) {
    S.flash = msg;
    S.page = 'colabora';
    if (r.ok) {
      await loadMyTeams(render);
      await pullShared();
    }
    render();
  }
  welcome(msg);
}

// Enlace de invitación (/i/<código>/...): se abre directamente, sin registro ni inicio de sesión.
function startGuest(token) {
  initUi();
  S.guestOwner = false;
  S.gv = { yn: 'Sí', done: null };
  S.page = 'guest';
  loadGuest(token, render);
}

async function boot() {
  const g = GUEST_PATH.exec(location.pathname);
  if (g) return startGuest(g[1]);
  const tm = TEAM_PATH.exec(location.pathname);
  if (tm) history.replaceState(null, '', '/');
  // Muestra de la página de presentación en modo demostración: /?portada
  if (!authEnabled) return new URLSearchParams(location.search).has('portada') ? showPortada(showAuth) : startApp();
  initAuth();
  let invInfo = null;
  if (tm) {
    // Enlace de invitación al equipo: se guarda para aceptarla al entrar y se enseña encima del acceso.
    rememberInvite(tm[1]);
    showAuth('cargando');
    try {
      invInfo = Object.assign({ token: tm[1] }, await readInvite(tm[1]));
      setInvite(invInfo);
    } catch (e) {
      setInvite(null);
    }
  }
  let recovering = fromRecoveryLink;
  onAuthChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      recovering = true;
      showAuth('nueva', () => { recovering = false; getSession().then(s => s && enter(s)); });
    }
  });
  const session = await getSession();
  if (recovering) return showAuth('nueva', () => { recovering = false; getSession().then(s => s && enter(s)); });
  if (session) return enter(session);
  const ready = s => s && enter(s);
  // Quien llega a la web sin cuenta ve la presentación; con una invitación o un enlace del correo, va directo al acceso.
  if (!tm && location.pathname === '/' && (!location.hash || location.hash === '#precios') && !location.search) return showPortada(v => showAuth(v, ready));
  showAuth(invInfo && invInfo.estado === 'pendiente' && !invInfo.cuenta ? 'crear' : 'entrar', ready);
}

boot();
