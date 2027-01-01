// Estado compartido de la app (datos de equipo, chat, usuario y estado de la interfaz).
import { PAL, TODAY } from '../config/constants.js';
import { iso } from '../lib/format.js';

export const S = {
  storeFail: false,
  TEAM: [{
  id: 'c1',
  n: 'Paula Romero',
  rol: 'Coordinadora',
  mail: 'paula@ejemplo.com',
  c: PAL[1]
}, {
  id: 'c2',
  n: 'Andrés Vega',
  rol: 'Logística y proveedores',
  mail: 'andres@ejemplo.com',
  c: PAL[2]
}, {
  id: 'c3',
  n: 'Irene Soto',
  rol: 'Diseño y decoración',
  mail: 'irene@ejemplo.com',
  c: PAL[3]
}],
  CHAT: [{
  ch: 'general',
  from: 'c1',
  txt: 'Buenos días equipo, esta semana cerramos el cumpleaños de Carmen.',
  ts: '2026-12-01T09:12'
}, {
  ch: 'general',
  from: 'yo',
  txt: 'Perfecto. Andrés, ¿puedes mirar lo del catering del kick-off?',
  ts: '2026-12-01T09:20'
}, {
  ch: 'general',
  from: 'c2',
  txt: 'Sí, hoy llamo al hotel y os cuento.',
  ts: '2026-12-01T09:31'
}, {
  ch: 'Boda Marta y Javier',
  from: 'c3',
  txt: 'He subido la paleta y el plano de mesas a Inspiración.',
  ts: '2026-12-01T17:05'
}, {
  ch: 'Boda Marta y Javier',
  from: 'yo',
  txt: '¡Me encanta! Se los enseño a los novios el jueves.',
  ts: '2026-12-01T17:40'
}],
  wTab: 'Tareas',
  wWho: 'Todos',
  wCh: 'general',
  USER: {
  n: 'Lucía',
  empresa: '',
  mail: 'lucia@ejemplo.com',
  plan: 'professional',
  trialUsed: null,
  trial: null
},
  acctView: 'main',
  flash: '',
  gMode: 'lista',
  docF: 'Todos',
  calMode: 'puntos',
  calView: 'mes',
  ckF: 'Pendientes',
  ckE: 'Todos',
  page: 'inicio',
  cur: 0,
  tab: 'Resumen',
  newType: 'Boda',
  filter: 'Todos',
  calY: TODAY.getFullYear(),
  calM: TODAY.getMonth(),
  selDay: iso(TODAY),
  gv: {
  yn: 'Sí',
  done: null
},
  guestOwner: true,
  guestEv: null,
  edSave: null,
  edDel: null,
  delArm: 0,
  pDel: null,
  shareSel: null,
  // Recorrido de bienvenida en marcha: guarda aparte los datos reales mientras se enseña el ejemplo (components/tour.js).
  tour: null,
};
