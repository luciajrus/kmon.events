// Suscripciones (pendiente).
// Los planes, precios y límites están en config/constants.js (PLANS).
// Hoy el cambio de plan y la prueba gratis son simulados y se guardan en el navegador.
// Aquí se conectará el cobro (recomendado: Stripe Checkout + webhooks en /api).
// Ver docs/ARQUITECTURA.md.

export async function startCheckout(/* planKey */) {
  throw new Error('Pagos todavía no conectados');
}

export async function startTrial(/* planKey */) {
  // Pendiente: el servidor debe comprobar que el correo no haya usado ya una prueba.
  throw new Error('Pruebas gratis todavía no conectadas al servidor');
}
