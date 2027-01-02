// Constantes de la app: fecha de hoy, áreas, plantillas por tipo de evento, estados, colores y planes de suscripción.

export const TODAY = (() => {
  const n = new Date();
  return new Date(n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'));
})();

export const AREAS = ['Lugar', 'Proveedores', 'Invitados', 'Presupuesto', 'Logística', 'Comunicación'];
// Plantillas por tipo: tareas [texto, área, días antes] y proveedores imprescindibles

export // Plantillas por tipo: tareas [texto, área, días antes] y proveedores imprescindibles
const TPL = {
  Boda: {
    t: [['Reservar finca o salón', 'Lugar', 300], ['Contratar catering y cerrar menú', 'Proveedores', 240], ['Fotógrafo y vídeo', 'Proveedores', 240], ['Enviar save the date', 'Comunicación', 180], ['Enviar invitaciones', 'Comunicación', 90], ['Prueba de menú', 'Proveedores', 60], ['Cerrar lista de RSVP', 'Invitados', 30], ['Plano de mesas', 'Invitados', 20], ['Transporte de invitados', 'Logística', 30], ['Pago final a proveedores', 'Presupuesto', 7], ['Ensayo de ceremonia', 'Logística', 1]],
    v: ['Catering', 'Fotografía', 'Música', 'Flores', 'Transporte']
  },
  Corporativo: {
    t: [['Reservar sede y salas', 'Lugar', 120], ['Definir agenda y ponentes', 'Comunicación', 90], ['Contratar audiovisuales', 'Proveedores', 60], ['Abrir inscripciones', 'Invitados', 60], ['Catering de pausas y comida', 'Proveedores', 45], ['Acreditaciones y señalética', 'Logística', 14], ['Recordatorio a asistentes', 'Comunicación', 3], ['Facturación y cierre', 'Presupuesto', -7]],
    v: ['Audiovisuales', 'Catering', 'Imprenta', 'Azafatas']
  },
  Cumpleaños: {
    t: [['Elegir y reservar lugar', 'Lugar', 45], ['Enviar invitaciones', 'Comunicación', 21], ['Encargar tarta', 'Proveedores', 10], ['Decoración', 'Logística', 7], ['Confirmar asistencia', 'Invitados', 5]],
    v: ['Tarta', 'Decoración']
  },
  Conferencia: {
    t: [['Reservar auditorio', 'Lugar', 180], ['Call for speakers', 'Comunicación', 150], ['Web e inscripciones', 'Comunicación', 120], ['Bloqueo de hotel', 'Logística', 90], ['Streaming y sonido', 'Proveedores', 60], ['Patrocinios cerrados', 'Presupuesto', 45], ['Kit de bienvenida', 'Logística', 14]],
    v: ['Audiovisuales', 'Streaming', 'Catering', 'Hotel', 'Imprenta']
  },
  Cena: {
    t: [['Reservar el sitio', 'Lugar', 30], ['Avisar a los invitados', 'Comunicación', 21], ['Decidir el menú', 'Proveedores', 14], ['Preguntar por alergias y menús especiales', 'Invitados', 12], ['Confirmar cuántos vienen', 'Invitados', 5], ['Encargar las bebidas', 'Proveedores', 4], ['Preparar la mesa y la decoración', 'Logística', 1]],
    v: []
  },
  Comida: {
    t: [['Reservar el sitio', 'Lugar', 30], ['Avisar a los invitados', 'Comunicación', 21], ['Decidir el menú', 'Proveedores', 14], ['Preguntar por alergias y menús especiales', 'Invitados', 12], ['Confirmar cuántos vienen', 'Invitados', 5], ['Encargar las bebidas', 'Proveedores', 4], ['Preparar la mesa y la decoración', 'Logística', 1]],
    v: []
  },
  Fiesta: {
    t: [['Reservar el local', 'Lugar', 45], ['Enviar invitaciones', 'Comunicación', 21], ['Contratar la música', 'Proveedores', 30], ['Encargar comida y picoteo', 'Proveedores', 14], ['Encargar las bebidas', 'Proveedores', 7], ['Decoración', 'Logística', 7], ['Confirmar asistencia', 'Invitados', 5], ['Organizar la recogida y la limpieza', 'Logística', 2]],
    v: ['Música', 'Bebidas']
  },
  Bautizo: {
    t: [['Reservar fecha en la iglesia', 'Lugar', 90], ['Reservar el sitio de la celebración', 'Lugar', 75], ['Enviar invitaciones', 'Comunicación', 45], ['Contratar catering y cerrar menú', 'Proveedores', 45], ['Fotógrafo', 'Proveedores', 45], ['Encargar la tarta', 'Proveedores', 14], ['Preparar los detalles para los invitados', 'Logística', 14], ['Confirmar asistencia', 'Invitados', 10]],
    v: ['Catering', 'Fotografía']
  },
  Comunión: {
    t: [['Confirmar fecha y hora en la iglesia', 'Lugar', 150], ['Reservar el sitio de la celebración', 'Lugar', 150], ['Elegir el traje o vestido', 'Logística', 90], ['Contratar catering y cerrar menú', 'Proveedores', 90], ['Fotógrafo', 'Proveedores', 75], ['Enviar invitaciones', 'Comunicación', 60], ['Encargar la tarta', 'Proveedores', 21], ['Preparar los detalles para los invitados', 'Logística', 21], ['Confirmar asistencia', 'Invitados', 15]],
    v: ['Catering', 'Fotografía']
  },
  Despedida: {
    t: [['Acordar la fecha con el grupo', 'Comunicación', 60], ['Elegir y reservar la actividad', 'Proveedores', 45], ['Reservar dónde cenar', 'Lugar', 30], ['Organizar el transporte', 'Logística', 21], ['Recoger el dinero de cada persona', 'Presupuesto', 21], ['Comprar disfraces y detalles', 'Logística', 10], ['Confirmar quién viene', 'Invitados', 10]],
    v: ['Actividad']
  },
  Otro: {
    t: [['Reservar el sitio', 'Lugar', 45], ['Avisar a los invitados', 'Comunicación', 21], ['Preparar el material necesario', 'Logística', 7], ['Confirmar asistencia', 'Invitados', 5], ['Repasar gastos y pagos pendientes', 'Presupuesto', 3]],
    v: []
  }
};

// Colores de evento: una sola gama cálida que encaja con el beige, el chocolate y el burdeos de la marca
// (vino, terracota, oliva, ciruela, caramelo, azul humo, rosa viejo, salvia; elegida por la dueña el 2027-01-02). Todos admiten texto blanco encima.
export const PAL = ['#7A2E3A', '#AE5D3B', '#6B6A3C', '#6B4257', '#96693A', '#4F6472', '#A25F65', '#55695A'];

// Estados de un proveedor, del menos al más comprometido.
export const VST = ['Por contactar', 'Presupuesto pedido', 'Presupuesto recibido', 'Contratado', 'Descartado'];

export const STS = ['Pendiente', 'En curso', 'Hecha'];

export const PLANS = [{
  k: 'starter',
  n: 'Starter',
  price: 0,
  who: 'Para particulares y personas que quieren probar la plataforma.',
  ev: 1,
  team: 0,
  gb: 0.5,
  guests: 30,
  inc: ['1 evento activo', 'Creación y edición de eventos', 'Checklist de tareas', 'Calendario básico', 'Gestión de invitados (hasta 30)', 'Gestión básica de proveedores', 'Presupuesto básico', 'Cronograma del evento', 'Invitaciones digitales básicas', '500 MB de almacenamiento'],
  no: ['Sin gestión de equipos', 'Sin chat interno', 'Sin informes avanzados', 'Sin automatizaciones']
}, {
  k: 'individual',
  n: 'Individual',
  price: 9.99,
  who: 'Para organizadores independientes y particulares que organizan varios eventos.',
  ev: 5,
  team: 0,
  gb: 5,
  guests: Infinity,
  inc: ['Hasta 5 eventos activos', 'Invitados ilimitados', 'Gestión avanzada de proveedores', 'Comparación de presupuestos', 'Control de pagos y facturas', 'Moodboards y temática', 'Invitaciones personalizables', 'Cronogramas avanzados', 'Recordatorios automáticos', 'Exportación de documentos PDF', '5 GB de almacenamiento', '1 usuario']
}, {
  k: 'professional',
  n: 'Professional',
  price: 24.99,
  who: 'Para profesionales del sector de eventos y organizadores independientes.',
  ev: 15,
  team: 5,
  gb: 50,
  guests: Infinity,
  top: 1,
  inc: ['Hasta 15 eventos activos', 'Hasta 5 miembros del equipo', 'Asignación de tareas', 'Chat interno', 'Documentación compartida', 'Gestión de personal externo', 'Control de presupuestos avanzado', 'Informes de rentabilidad', 'Gestión de acreditaciones', 'Invitaciones con códigos QR', 'Control de asistencia', 'Plantillas profesionales de eventos', 'Informes posteriores al evento', 'Documentos con tu identidad visual', '50 GB de almacenamiento']
}, {
  k: 'agency',
  n: 'Agency',
  price: 59.99,
  who: 'Para agencias de eventos, empresas y equipos profesionales.',
  ev: Infinity,
  team: 15,
  gb: 250,
  guests: Infinity,
  inc: ['Eventos activos ilimitados', 'Hasta 15 miembros del equipo', 'Varios proyectos simultáneos', 'Roles y permisos personalizados', 'Panel de control de la agencia', 'Gestión de varios clientes', 'Personalización con tu logotipo', 'Informes financieros globales', 'Gestión avanzada de proveedores', 'Base de datos de clientes', 'Gestión de personal y turnos', '250 GB de almacenamiento', 'Soporte prioritario', 'Usuarios adicionales con coste extra']
}];

export const COL = {
  Boda: 'var(--pink)',
  Corporativo: 'var(--olive)',
  Cumpleaños: 'var(--lav)',
  Conferencia: 'var(--ochre)'
};

export const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

