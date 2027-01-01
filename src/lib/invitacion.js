// Lo que la organizadora decide sobre la invitación. Lo usan la app y el servidor (api/invitacion.js): sin dependencias.
// - e.invLugar = 0: el lugar no se enseña a los invitados (sale "Lugar por confirmar").
// - e.invLim = 'AAAA-MM-DD': último día para responder; después el formulario se cierra.
// - e.invPide = { tel, mail, plus, menu, note }: 0 no se pide, 2 obligatorio para quien asiste; sin dato, opcional.
export const CAMPOS = [['tel', 'Teléfono'], ['mail', 'Email'], ['plus', 'Acompañantes'], ['menu', 'Alergias o menú'], ['note', 'Mensaje del invitado']];
const OBLIGABLES = ['tel', 'mail'];

export const obligable = k => OBLIGABLES.includes(k);

export function pide(e, k) {
  const v = e.invPide && e.invPide[k];
  return v === 0 ? 0 : v === 2 && obligable(k) ? 2 : 1;
}

export const lugarInv = e => e.invLugar === 0 ? '' : e.place || '';

export const limiteInv = e => /^\d{4}-\d{2}-\d{2}$/.test(e.invLim || '') ? e.invLim : '';

// "3 de julio"
export const diaMes = s => new Date(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export const confirma = e => 'Confirma tu asistencia' + (limiteInv(e) ? ' hasta el ' + diaMes(limiteInv(e)) : '');

// hoy: 'AAAA-MM-DD'. El último día todavía se puede responder.
export const plazoCerrado = (e, hoy) => !!limiteInv(e) && hoy > limiteInv(e);

// Quita de una respuesta lo que no se pide (así no pisa lo que la organizadora ya tenga apuntado).
export function soloPedido(e, r) {
  const x = { ...r };
  CAMPOS.forEach(([k]) => {
    if (!pide(e, k)) delete x[k];
  });
  return x;
}

// Dato obligatorio que falta en una respuesta, o ''.
export function falta(e, r) {
  if (r.rsvp !== 'Sí') return '';
  const c = CAMPOS.find(([k]) => pide(e, k) === 2 && !String(r[k] || '').trim());
  return c ? c[1].toLowerCase() : '';
}
