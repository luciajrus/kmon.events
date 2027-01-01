// Evento de ejemplo del recorrido de bienvenida (src/components/tour.js).
// Solo vive en memoria mientras dura el recorrido: nunca se guarda en la cuenta ni cuenta para los límites del plan.
// Las fechas se calculan desde hoy para que siempre haya algo atrasado, algo cercano y algo hecho.
import { PAL, TODAY } from '../config/constants.js';
import { iso } from '../lib/format.js';
import { SEED_INSP } from './seed.js';

const day = n => {
  const x = new Date(TODAY);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const g = (n, a, rsvp, menu = '', plus = 0, via = 0) => ({ n, a, tel: '', mail: '', rsvp, menu, plus, via, vino: 0 });

const inv = { estado: 'unido', uid: 'ejemplo' };
export const exampleTeam = () => [
  { id: 'ej1', n: 'Paula Romero', rol: 'Coordinadora', mail: 'paula@ejemplo.com', inv, c: PAL[1] },
  { id: 'ej2', n: 'Andrés Vega', rol: 'Logística y proveedores', mail: 'andres@ejemplo.com', inv, c: PAL[3] },
  { id: 'ej3', n: 'Irene Soto', rol: 'Diseño y decoración', mail: 'irene@ejemplo.com', inv, c: PAL[5] }
];

export const exampleChat = () => [
  { ch: 'general', from: 'ej2', txt: 'El grupo de música nos guarda la fecha hasta el viernes.', ts: day(-1) + 'T10:12' },
  { ch: 'general', from: 'yo', txt: 'Genial, lo confirmo hoy con Clara y Hugo.', ts: day(-1) + 'T10:20' },
  { ch: 'general', from: 'ej3', txt: 'Os he subido el plano de mesas a Temática.', ts: day(-1) + 'T17:05' }
];

export const exampleEvent = () => ({
  name: 'Boda de Clara y Hugo',
  type: 'Boda',
  date: day(64),
  place: 'Finca Los Olivos, Toledo',
  guests: 120,
  budget: 26000,
  tema: 'Jardín romántico en tonos pastel',
  invTok: 'ejemplo',
  share: ['ej1', 'ej3'],
  need: ['Catering', 'Fotografía', 'Flores'], // pocos avisos, para que el resumen del ejemplo sea corto
  tasks: [
    ['Reservar la finca', 'Lugar', day(-120), 1, 'ej1', 'Hecha'],
    ['Cerrar el menú con el catering', 'Proveedores', day(-20), 1, 'ej2', 'Hecha'],
    ['Enviar las invitaciones', 'Comunicación', day(-9), 1, 'ej1', 'Hecha'],
    ['Contratar la música', 'Proveedores', day(-4), 0, 'ej2', 'En curso'],
    ['Elegir las flores', 'Proveedores', day(3), 0, 'ej3', 'En curso'],
    ['Prueba de menú', 'Proveedores', day(8), 0, 'ej1', 'Pendiente'],
    ['Reservar el autobús de invitados', 'Logística', day(25), 0, 'ej2', 'Pendiente'],
    ['Cerrar la lista de invitados', 'Invitados', day(34), 0, 'ej1', 'Pendiente'],
    ['Plano de mesas', 'Invitados', day(44), 0, 'ej3', 'Pendiente'],
    ['Pago final a proveedores', 'Presupuesto', day(57), 0, '', 'Pendiente']
  ],
  vendors: [
    ['Finca Los Olivos', 'Lugar', 'Contratado', 7500, 7500],
    ['Catering Sabores', 'Catering', 'Contratado', 10800, 3000],
    ['Estudio Luz', 'Fotografía', 'Contratado', 2100, 700],
    ['Floristería Jazmín', 'Flores', 'Presupuesto pedido', 1400, 0]
  ],
  gl: [
    g('Carmen', 'García López', 'Sí', 'Vegetariana', 1, 1),
    g('Luis', 'Ortega Ramos', 'Sí', '', 2, 1),
    { ...g('Ana', 'Ruiz Martín', 'Sí'), vino: 1 },
    g('Sofía', 'Navarro Díaz', 'Sí', 'Alergia a frutos secos', 0, 1),
    g('Pedro', 'Sanz Gil', 'Pendiente'),
    g('Íñigo', 'Etxeberria', 'Pendiente', 'Sin gluten'),
    g('Laura', 'Méndez Ríos', 'No')
  ],
  sched: [['12:30', 'Llegada de los invitados'], ['13:00', 'Ceremonia en el jardín'], ['14:00', 'Cóctel'], ['15:30', 'Banquete'], ['18:30', 'Baile']],
  insp: SEED_INSP.map(f => ({ ...f })),
  docs: [
    { name: 'Contrato de la finca.pdf', cat: 'Contrato', size: 184000, date: day(-118), amount: 7500 },
    { name: 'Presupuesto de flores.pdf', cat: 'Presupuesto', size: 120000, date: day(-6), amount: 1400 }
  ]
});
