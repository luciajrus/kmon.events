// Carga y guardado de datos a través de services/storage.js: en el navegador (modo demostración)
// o en la base de datos de Supabase cuando hay cuenta (cada usuario tiene sus propios datos).
import { isCloud, storage } from './storage.js';
import { EVENTS, SEEDASSIGN, SEEDS } from '../data/seed.js';
import { S } from '../state/store.js';
import { schedulePush } from './compartir.js';

export function norm(e) {
  const sd = SEEDS.find(x => x.name === e.name);
  if (!e.gl) e.gl = sd && sd.gl ? sd.gl : (e.people || []).map(p => ({
    n: p[0],
    a: '',
    tel: '',
    mail: '',
    rsvp: p[1],
    menu: p[2] || '',
    vino: 0
  }));
  if (e.tema === undefined && sd && sd.tema) e.tema = sd.tema;
  if (!e.insp) e.insp = sd && sd.insp ? sd.insp : [];
  if (!e.docs) e.docs = sd && sd.docs ? sd.docs : [];
  delete e.people;
  return e;
}

// Durante el recorrido de bienvenida lo que hay en pantalla es un ejemplo: no se guarda nada y queda apuntado para después.
const onTour = k => S.tour && S.tour.pend.add(k);

export const saveTeam = () => {
  if (onTour('team')) return;
  try {
    storage.setItem('ev-team', JSON.stringify({
      team: S.TEAM,
      chat: S.CHAT
    }));
    schedulePush();
  } catch (x) {
    S.storeFail = true;
  }
};

export const saveUser = () => {
  if (onTour('user')) return;
  try {
    storage.setItem('ev-user', JSON.stringify(S.USER));
  } catch (x) {}
};

export const save = () => {
  if (onTour('events')) return;
  try {
    // Los eventos que otras personas comparten conmigo no se guardan en mis datos (services/compartir.js).
    storage.setItem('ev-proto3', JSON.stringify(EVENTS.filter(e => !e._shared)));
    S.storeFail = false;
    schedulePush();
  } catch (e) {
    S.storeFail = true;
  }
};

export function init() {
  // Con cuenta, cada usuario ve solo lo suyo: una cuenta nueva empieza vacía, sin los eventos ni el equipo de ejemplo.
  if (isCloud()) EVENTS.splice(0, EVENTS.length);
  try {
    const s = JSON.parse(storage.getItem('ev-proto3') || storage.getItem('ev-proto2'));
    if (Array.isArray(s) && (s.length || isCloud())) EVENTS.splice(0, EVENTS.length, ...s);
  } catch (e) {}
  EVENTS.forEach(norm);
  try {
    const T = JSON.parse(storage.getItem('ev-team'));
    if (T && T.team) {
      S.TEAM = T.team;
      S.CHAT = T.chat || S.CHAT;
    } else if (isCloud()) {
      S.TEAM = [];
      S.CHAT = [];
    } else {
      EVENTS.forEach(e => e.tasks.forEach(t => {
        const a = SEEDASSIGN[t[0]];
        if (a && !t[3] && !t[4]) {
          t[4] = a[0];
          t[5] = a[1];
        }
      }));
      if (EVENTS[0] && EVENTS[0].docs[0]) EVENTS[0].docs[0].shared = ['c1', 'c2'];
    }
  } catch (x) {}
  if (isCloud()) S.USER = { n: '', empresa: '', mail: '', plan: 'starter', trialUsed: null, trial: null };
  try {
    const u = JSON.parse(storage.getItem('ev-user'));
    if (u && u.plan) {
      S.USER = Object.assign(S.USER, u);
      if (!S.USER.mail && !isCloud()) S.USER.mail = 'lucia@ejemplo.com';
    }
  } catch (x) {}
}
