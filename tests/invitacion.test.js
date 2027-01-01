// Reglas de la invitación (lugar oculto, plazo y datos que se piden). Se ejecuta con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { confirma, falta, lugarInv, pide, plazoCerrado, soloPedido } from '../src/lib/invitacion.js';

test('un evento de antes sigue igual: lugar a la vista, sin plazo y todo opcional', () => {
  const e = { place: 'Casa Lago' };
  assert.equal(lugarInv(e), 'Casa Lago');
  assert.equal(plazoCerrado(e, '2027-01-01'), false);
  assert.equal(confirma(e), 'Confirma tu asistencia');
  const r = { rsvp: 'Sí', tel: '', plus: 2, note: '' };
  assert.deepEqual(soloPedido(e, r), r);
  assert.equal(falta(e, r), '');
});

test('lugar oculto y plazo, que incluye el último día', () => {
  const e = { place: 'Madrid, por decidir', invLugar: 0, invLim: '2027-07-03' };
  assert.equal(lugarInv(e), '');
  assert.equal(plazoCerrado(e, '2027-07-03'), false);
  assert.equal(plazoCerrado(e, '2027-07-04'), true);
  assert.equal(confirma(e), 'Confirma tu asistencia hasta el 3 de julio');
});

test('lo que no se pide se quita y lo obligatorio solo se exige a quien asiste', () => {
  const e = { invPide: { tel: 2, plus: 0, note: 2 } };
  assert.equal(pide(e, 'note'), 1);
  assert.equal('plus' in soloPedido(e, { rsvp: 'Sí', plus: 3 }), false);
  assert.equal(falta(e, { rsvp: 'Sí', tel: ' ' }), 'teléfono');
  assert.equal(falta(e, { rsvp: 'No' }), '');
});
