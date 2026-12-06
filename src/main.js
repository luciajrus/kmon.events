// Punto de entrada: carga estilos, datos y conecta la interfaz.
import './styles/index.css';
import { init as init7 } from './components/newEventDialog.js';
import { init as init6 } from './app/router.js';
import { init as init5 } from './components/shareDialog.js';
import { init as init4 } from './app/events.js';
import { init as init3 } from './services/files.js';
import { init as init2 } from './components/previewDialog.js';
import { init as init1 } from './components/editDialog.js';
import { init as init0 } from './services/persistence.js';
import { render } from './app/router.js';
import { EVENTS } from './data/seed.js';
import { slugOf } from './lib/domain.js';
import { S } from './state/store.js';

init0(); // persistence.js
init1(); // editDialog.js
init2(); // previewDialog.js
init3(); // files.js
init4(); // events.js
init5(); // shareDialog.js
init6(); // router.js
init7(); // newEventDialog.js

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
