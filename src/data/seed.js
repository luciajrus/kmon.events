// Datos de ejemplo (eventos, temática y documentos de muestra). Se usan solo la primera vez o si no hay datos guardados.

export const EVENTS = [{
  name: 'Boda Marta y Javier',
  type: 'Boda',
  date: '2027-06-12',
  place: 'Finca Los Olivos, Toledo',
  guests: 150,
  budget: 32000,
  tasks: [['Reservar finca o salón', 'Lugar', '2026-08-01', 1], ['Contratar catering y cerrar menú', 'Proveedores', '2026-10-15', 1], ['Fotógrafo y vídeo', 'Proveedores', '2026-10-15', 1], ['Enviar save the date', 'Comunicación', '2026-12-14', 0], ['Contratar música', 'Proveedores', '2026-11-10', 0], ['Enviar invitaciones', 'Comunicación', '2027-03-14', 0], ['Prueba de menú', 'Proveedores', '2027-04-13', 0], ['Cerrar lista de RSVP', 'Invitados', '2027-05-13', 0], ['Plano de mesas', 'Invitados', '2027-05-23', 0], ['Transporte de invitados', 'Logística', '2027-05-13', 0], ['Pago final a proveedores', 'Presupuesto', '2027-06-05', 0]],
  vendors: [['Finca Los Olivos', 'Lugar', 'Contratado', 9500, 4000], ['Catering Sabores', 'Catering', 'Contratado', 13500, 3000], ['Lucía Foto', 'Fotografía', 'Contratado', 2800, 800], ['Floristería Jazmín', 'Flores', 'Presupuesto pedido', 1600, 0]],
  gl: [{
    n: 'Carmen',
    a: 'García López',
    tel: '600 111 222',
    mail: 'carmen.g@ejemplo.com',
    rsvp: 'Sí',
    menu: 'Vegetariana',
    vino: 0
  }, {
    n: 'Luis',
    a: 'García López',
    tel: '600 111 223',
    mail: '',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Ana',
    a: 'Ruiz Martín',
    tel: '611 222 333',
    mail: 'ana.ruiz@ejemplo.com',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Pedro',
    a: 'Sanz Gil',
    tel: '622 333 444',
    mail: '',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }, {
    n: 'Marina',
    a: 'Sanz Gil',
    tel: '622 333 445',
    mail: 'marina@ejemplo.com',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }, {
    n: 'Íñigo',
    a: 'Etxeberria',
    tel: '633 444 555',
    mail: '',
    rsvp: 'Pendiente',
    menu: 'Sin gluten',
    vino: 0
  }, {
    n: 'Laura',
    a: 'Méndez Ríos',
    tel: '644 555 666',
    mail: 'laura.m@ejemplo.com',
    rsvp: 'No',
    menu: '',
    vino: 0
  }, {
    n: 'Sofía',
    a: 'Navarro Díaz',
    tel: '655 666 777',
    mail: '',
    rsvp: 'Sí',
    menu: 'Alergia a frutos secos',
    vino: 0
  }],
  sched: [['12:30', 'Llegada de invitados y bebida de bienvenida'], ['13:00', 'Ceremonia en el jardín'], ['14:00', 'Cóctel'], ['15:30', 'Banquete'], ['18:30', 'Baile y barra libre'], ['22:00', 'Fin y transporte de vuelta']]
}, {
  name: 'Kick-off ventas 2027',
  type: 'Corporativo',
  date: '2027-01-20',
  place: 'Hotel Meliá Castilla, Madrid',
  guests: 220,
  budget: 45000,
  tasks: [['Reservar sede y salas', 'Lugar', '2026-09-22', 1], ['Definir agenda y ponentes', 'Comunicación', '2026-10-22', 1], ['Contratar audiovisuales', 'Proveedores', '2026-11-21', 0], ['Abrir inscripciones', 'Invitados', '2026-11-21', 1], ['Catering de pausas y comida', 'Proveedores', '2026-12-06', 0], ['Acreditaciones y señalética', 'Logística', '2027-01-06', 0], ['Recordatorio a asistentes', 'Comunicación', '2027-01-17', 0]],
  vendors: [['Hotel Meliá Castilla', 'Lugar', 'Contratado', 18000, 9000], ['Catering del hotel', 'Catering', 'Presupuesto pedido', 12000, 0], ['Gráficas Norte', 'Imprenta', 'Contratado', 1400, 0]],
  gl: [{
    n: 'Javier',
    a: 'Ortega',
    tel: '610 000 101',
    mail: 'j.ortega@empresa.com',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Elena',
    a: 'Prieto',
    tel: '610 000 102',
    mail: 'e.prieto@empresa.com',
    rsvp: 'Sí',
    menu: 'Vegetariana',
    vino: 0
  }, {
    n: 'Raúl',
    a: 'Campos',
    tel: '610 000 103',
    mail: 'r.campos@empresa.com',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Nuria',
    a: 'Vidal',
    tel: '610 000 104',
    mail: 'n.vidal@partner.com',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }, {
    n: 'Óscar',
    a: 'Molina',
    tel: '610 000 105',
    mail: 'o.molina@partner.com',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }, {
    n: 'Teresa',
    a: 'Blanco',
    tel: '610 000 106',
    mail: 't.blanco@empresa.com',
    rsvp: 'No',
    menu: '',
    vino: 0
  }],
  sched: [['09:00', 'Acreditación y café'], ['09:30', 'Bienvenida de dirección'], ['10:30', 'Resultados 2026'], ['12:00', 'Talleres por región'], ['14:00', 'Comida'], ['16:00', 'Objetivos 2027 y premios'], ['18:00', 'Cóctel de cierre']]
}, {
  name: '50 cumpleaños de Carmen',
  type: 'Cumpleaños',
  date: '2026-12-13',
  place: 'Restaurante La Terraza',
  guests: 40,
  cena: 1,
  budget: 3000,
  tasks: [['Elegir y reservar lugar', 'Lugar', '2026-10-29', 1], ['Enviar invitaciones', 'Comunicación', '2026-11-22', 1], ['Encargar tarta', 'Proveedores', '2026-12-03', 0], ['Decoración', 'Logística', '2026-12-06', 0], ['Confirmar asistencia', 'Invitados', '2026-12-08', 0]],
  vendors: [['La Terraza', 'Lugar', 'Contratado', 2200, 500], ['Pastelería Dulce', 'Tarta', 'Contratado', 120, 0]],
  gl: [{
    n: 'Carmen',
    a: 'Robles',
    tel: '699 100 200',
    mail: '',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Antonio',
    a: 'Robles',
    tel: '699 100 201',
    mail: '',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Pilar',
    a: 'Herrero',
    tel: '699 100 202',
    mail: 'pilar.h@ejemplo.com',
    rsvp: 'Sí',
    menu: 'Vegana',
    vino: 0
  }, {
    n: 'Marta',
    a: 'Iglesias',
    tel: '699 100 203',
    mail: '',
    rsvp: 'Sí',
    menu: '',
    vino: 0
  }, {
    n: 'Diego',
    a: 'Fuentes',
    tel: '699 100 204',
    mail: '',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }, {
    n: 'Rosa',
    a: 'Lorenzo',
    tel: '699 100 205',
    mail: 'rosa.l@ejemplo.com',
    rsvp: 'Pendiente',
    menu: '',
    vino: 0
  }],
  sched: [['20:30', 'Llegada'], ['21:00', 'Cena'], ['23:00', 'Tarta y sorpresa'], ['23:30', 'Música']]
}];

export const svg = b => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b);

export const SEED_INSP = [{
  name: 'Paleta de colores',
  kind: 'img',
  data: svg('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#f6eee6"/>' + ['#e9b7c3', '#c9b3e0', '#d8c3a5', '#a3b18a', '#f2d0a9'].map((c, i) => `<circle cx="${60 + i * 70}" cy="130" r="48" fill="${c}"/>`).join('') + '<text x="200" y="250" text-anchor="middle" font-family="Georgia" font-size="22" fill="#6b5446">Rosa empolvado, lavanda y oliva</text></svg>')
}, {
  name: 'Plano de mesas.svg',
  kind: 'img',
  data: svg('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="420"><rect width="400" height="420" fill="#fdfaf5"/><rect x="100" y="20" width="200" height="40" rx="6" fill="#e9b7c3"/><text x="200" y="46" text-anchor="middle" font-family="Arial" font-size="14" fill="#4a3a30">Presidencia</text>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => {
    const x = 80 + i % 3 * 120,
      y = 130 + Math.floor(i / 3) * 110;
    return `<circle cx="${x}" cy="${y}" r="36" fill="#e6ddf4" stroke="#9b85c9"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Arial" font-size="14" fill="#4a3a30">Mesa ${i + 1}</text>`;
  }).join('') + '</svg>')
}, {
  name: 'Centro de mesa',
  kind: 'img',
  data: svg('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#efe4d6"/><rect x="60" y="380" width="280" height="20" rx="4" fill="#c8a98a"/><rect x="170" y="250" width="60" height="130" rx="20" fill="#d9e3d0" opacity=".8"/>' + [[150, 200, '#e9b7c3'], [200, 170, '#f4d3dc'], [250, 205, '#c9b3e0'], [180, 230, '#f8e2e8'], [225, 235, '#e09aae']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="38" fill="${c}"/>`).join('') + '<path d="M200 250 Q170 150 120 120 M200 250 Q240 140 290 110" stroke="#8c9a6a" stroke-width="5" fill="none"/></svg>')
}];

export const SEED_DOCS = [{
  name: 'Contrato Finca Los Olivos.pdf',
  cat: 'Contrato',
  size: 184000,
  date: '2026-08-01',
  amount: 9500
}, {
  name: 'Factura señal finca.pdf',
  cat: 'Factura',
  size: 92000,
  date: '2026-08-03',
  amount: 4000
}, {
  name: 'Presupuesto Floristería Jazmín.pdf',
  cat: 'Presupuesto',
  size: 120000,
  date: '2026-11-12',
  amount: 1600
}];

EVENTS[0].insp = SEED_INSP;
EVENTS[0].tema = 'Jardín romántico en tonos pastel';
EVENTS[0].docs = SEED_DOCS;
export const SEEDS = EVENTS.map(e => e);

export const SEEDASSIGN = {
  'Contratar música': ['c2', 'En curso'],
  'Enviar save the date': ['c3', 'Pendiente'],
  'Contratar audiovisuales': ['c2', 'En curso'],
  'Catering de pausas y comida': ['c2', 'Pendiente'],
  'Encargar tarta': ['c1', 'En curso'],
  'Decoración': ['c3', 'Pendiente'],
  'Confirmar asistencia': ['c1', 'Pendiente'],
  'Acreditaciones y señalética': ['c3', 'Pendiente']
};

