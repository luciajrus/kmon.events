// Frases de ejemplo para el análisis del texto al crear un evento. Se ejecuta con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBrief, schedFrom } from '../src/lib/brief.js';

const casos = [
  ['es una cena en casa lago a las 7 de la tarde para 25 personas', { name: 'Cena en Casa Lago', type: 'Cena', hora: '19:00', place: 'Casa Lago', guests: 25, date: '' }],
  ['25 personas, cena, casa lago, 7 de la tarde', { name: 'Cena en Casa Lago', type: 'Cena', hora: '19:00', place: 'Casa Lago', guests: 25 }],
  ['PRUEBA — Cena de verano del equipo el 15 de julio de 2027, 24 personas, presupuesto de 1.200 €, en Madrid, terraza o patio por decidir', { name: 'Cena de verano del equipo', type: 'Cena', date: '2027-07-15', place: 'Madrid', guests: 24, budget: 1200 }],
  ['Boda de Ana y Luis el 18 de septiembre de 2027 en la finca El Encinar, al aire libre, para 120 personas. Tenemos 24.000 €.', { name: 'Boda de Ana y Luis', type: 'Boda', date: '2027-09-18', place: 'Finca El Encinar', guests: 120, budget: 24000 }],
  ['Fiesta de Halloween para 50 personas, con 15 € de presupuesto por persona', { name: 'Fiesta de Halloween', type: 'Fiesta', budgetPerPerson: 15, budget: 750, tema: 'Halloween' }],
  ['Nos casamos en junio en Toledo! 150 invitados, unos 30k de presupuesto', { type: 'Boda', date: '', dateNote: 'en junio', place: 'Toledo', budget: 30000 }],
  ['Bautizo de Leo el 12/04/2027 a las 12:00 en la iglesia de San Juan. 20 adultos y 5 niños', { name: 'Bautizo de Leo', type: 'Bautizo', date: '2027-04-12', hora: '12:00', place: 'Iglesia de San Juan', guests: 25 }],
  ['cena con amigos a las nueve y media de la noche en lago azul, seremos unos treinta', { hora: '21:30', place: 'Lago Azul', guests: 30 }],
  ['BODA DE MARTA Y PEPE 5 DE JUNIO 2027 EN LA FINCA LA ALAMEDA 180 INVITADOS A LAS 18:30', { name: 'Boda de Marta y Pepe', date: '2027-06-05', guests: 180, hora: '18:30' }]
];
for (const [texto, espera] of casos) test(texto.slice(0, 60), () => {
  const r = analyzeBrief(texto);
  for (const k in espera) assert.equal(r[k], espera[k], k);
  assert.ok(r.tasks.length >= 5);
});

test('lo hecho se marca y lo descartado no aparece', () => {
  const r = analyzeBrief('Fiesta para 30 personas. Ya tenemos la música contratada. Sin decoración. Necesitamos comprar hielo');
  assert.ok(r.tasks.find(t => t.t === 'Contratar la música').done);
  assert.ok(!r.tasks.some(t => /decoración/i.test(t.t)));
  assert.ok(r.tasks.some(t => t.t === 'Comprar hielo'));
  assert.ok(!r.vendors.includes('Música'));
});

test('cronograma con las horas escritas', () => {
  const r = analyzeBrief('La ceremonia es a las 12 y la comida a las 14, boda de Marta y Javier, fiesta hasta las 2 de la madrugada');
  assert.deepEqual(schedFrom(r, r.hora, r.type), [['12:00', 'Ceremonia'], ['14:00', 'Comida']]);
});
