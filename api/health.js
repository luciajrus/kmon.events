// Función serverless de ejemplo para Vercel: GET /api/health
// Sirve para comprobar que las funciones del servidor funcionan tras el despliegue.
// Aquí irán más adelante los webhooks de pagos y las operaciones que necesiten servidor.
export default function handler(req, res) {
  res.status(200).json({ ok: true, app: 'organizador-de-eventos', time: new Date().toISOString() });
}
