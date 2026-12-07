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
import { render } from './app/router.js';
import { EVENTS } from './data/seed.js';
import { slugOf } from './lib/domain.js';
import { S } from './state/store.js';
import { authEnabled, fromRecoveryLink } from './services/supabase.js';
import { getSession, onAuthChange } from './services/auth.js';
import { applyAccount, loadAccount } from './services/account.js';
import { hideAuth, init as initAuth, showAuth } from './pages/acceso.js';

let started = false;

function startApp() {
  init0(); // persistence.js
  applyAccount();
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
  }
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
}

async function boot() {
  if (!authEnabled) return startApp();
  initAuth();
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
  showAuth('entrar', s => s && enter(s));
}

boot();
