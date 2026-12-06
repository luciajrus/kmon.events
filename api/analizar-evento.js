// Función serverless para Vercel: POST /api/analizar-evento
// Recibe el texto libre con el que la persona describe su evento y devuelve,
// con la API de Claude, los datos repartidos en los apartados de la app.
// Necesita la variable de entorno ANTHROPIC_API_KEY (solo en el servidor).
// Si no está configurada responde 503 y la app usa el análisis sin IA (src/lib/brief.js).
import Anthropic from '@anthropic-ai/sdk';

const MAX_CHARS = 8000;
const AREAS = ['Lugar', 'Proveedores', 'Invitados', 'Presupuesto', 'Logística', 'Comunicación'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'type', 'date', 'place', 'guests', 'budgetPerPerson', 'budget', 'tema', 'tasks', 'vendors'],
  properties: {
    name: { type: 'string', description: 'Nombre corto y bonito del evento, en español.' },
    type: { type: 'string', enum: ['Boda', 'Corporativo', 'Cumpleaños', 'Conferencia', 'Fiesta', 'Otro'] },
    date: { type: 'string', description: 'Fecha del evento en formato AAAA-MM-DD, o cadena vacía si no se dice.' },
    place: { type: 'string', description: 'Lugar concreto si se menciona; si no, cadena vacía.' },
    guests: { type: 'integer', description: 'Número de personas o invitados; 0 si no se dice.' },
    budgetPerPerson: { type: 'number', description: 'Presupuesto por persona en euros; 0 si no se dice.' },
    budget: { type: 'number', description: 'Presupuesto total en euros. Si solo hay presupuesto por persona, multiplícalo por las personas. 0 si no hay datos.' },
    tema: { type: 'string', description: 'Temática del evento (p. ej. Halloween, años 20); cadena vacía si no tiene.' },
    tasks: {
      type: 'array',
      description: 'Checklist completa de lo que hace falta para el evento, incluyendo lo que la persona no ha mencionado pero es necesario.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['t', 'area', 'daysBefore'],
        properties: {
          t: { type: 'string', description: 'Tarea concreta y breve, con cantidades cuando se conozcan (p. ej. "Encargar comida para 50 personas").' },
          area: { type: 'string', enum: AREAS },
          daysBefore: { type: 'integer', description: 'Días antes del evento en que debería estar hecha (negativo si es después).' }
        }
      }
    },
    vendors: {
      type: 'array',
      description: 'Categorías de proveedores que hay que contratar (p. ej. Catering, Decoración, Música, Lugar).',
      items: { type: 'string' }
    }
  }
};

const SYSTEM = `Eres el asistente de Kmon, una app para organizar eventos sin olvidar ningún detalle.
La persona describe su evento con sus propias palabras. Reparte esa información en los campos pedidos.
- Usa solo lo que se dice o se deduce con claridad del texto; no inventes nombres de lugares ni fechas.
- Si la fecha no trae año, elige la próxima vez que llegue esa fecha a partir de hoy.
- La checklist debe ser útil y completa para ese tipo de evento: entre 6 y 16 tareas, sin repetir, con cantidades cuando se conozcan, y con plazos realistas.
- Escribe en español de España, con un tono cuidado.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido' });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ error: 'IA no configurada' });
  }
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const text = String(body.text || '').trim();
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today || '') ? body.today : new Date().toISOString().slice(0, 10);
  if (!text) return res.status(400).json({ error: 'Falta el texto del evento' });
  if (text.length > MAX_CHARS) return res.status(413).json({ error: 'El texto es demasiado largo' });

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Hoy es ${today}.\n\nDescripción del evento:\n<evento>\n${text}\n</evento>` }]
    });
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      return res.status(502).json({ error: 'No se pudo analizar el texto' });
    }
    const out = response.content.find(b => b.type === 'text');
    const data = out ? safeJson(out.text) : null;
    if (!data) return res.status(502).json({ error: 'Respuesta no válida' });
    return res.status(200).json({ ok: true, source: 'ia', data });
  } catch (err) {
    console.error('analizar-evento', err && err.status, err && err.message);
    return res.status(502).json({ error: 'No se pudo conectar con la IA' });
  }
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch (e) {
    return null;
  }
}
