// Estados y dinero de los proveedores. Se ejecuta con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

// domain.js arrastra código del navegador que solo mira la dirección de la página.
globalThis.location = new URL('http://localhost/');
const { analyse, gastoDe, porContratar, sinCubrir } = await import('../src/lib/domain.js');

const ev = vendors => ({ type: 'Boda', date: '2099-01-01', budget: 5000, guests: 0, tasks: [], gl: [], sched: [], docs: [], need: ['Catering', 'Flores'], vendors });

test('solo lo contratado cuenta como comprometido', () => {
  const e = ev([['A', 'Catering', 'Contratado', 3000, 1000], ['B', 'Flores', 'Presupuesto recibido', 800, 0], ['C', 'Flores', 'Descartado', 900, 100]]);
  const A = analyse(e);
  assert.equal(A.spent, 3100);
  assert.equal(A.paid, 1100);
  assert.equal(gastoDe(e.vendors[1]), 0);
  assert.equal(porContratar(e).n, 800);
});

test('varias ofertas de lo mismo no se suman: cuenta la más barata', () => {
  assert.deepEqual(porContratar(ev([['A', 'Flores', 'Presupuesto recibido', 800, 0], ['B', 'flores', 'Presupuesto pedido', 600, 0]])), { n: 600, varios: true });
  assert.equal(porContratar(ev([['A', 'Flores', 'Contratado', 800, 0], ['B', 'Flores', 'Presupuesto pedido', 600, 0]])).n, 0);
});

test('una categoría queda cubierta aunque el contratado no sea el primero', () => {
  const e = ev([['A', 'Catering', 'Descartado', 10, 0], ['B', 'Catering', 'Contratado', 20, 0]]);
  assert.deepEqual(sinCubrir(e), ['Flores']);
  assert.ok(!analyse(e).miss.some(m => m.t.includes('catering')));
});

test('los avisos dicen en qué punto está el proveedor', () => {
  const m = analyse(ev([['B', 'Flores', 'Por contactar', 0, 0]])).miss.find(x => x.t.includes('flores'));
  assert.equal(m.s, 'B, por contactar');
});
