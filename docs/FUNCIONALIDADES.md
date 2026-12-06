# Qué es real y qué es demostrativo

"Real" quiere decir que funciona de verdad para quien usa la app en su navegador. Hoy todos los datos se guardan en ese navegador (localStorage): no pasan a otro dispositivo ni a otras personas. Eso cambia cuando se conecte la base de datos (ver `ARQUITECTURA.md`).

## Funciona de verdad

| Zona | Qué hace | Archivo principal |
|---|---|---|
| Inicio | Próximo evento con cuenta atrás, lo urgente de todos los eventos y lo que toca en 14 días | `src/pages/inicio.js` |
| Eventos | Tarjetas de todos los eventos con su preparación, pendientes y gasto; filtro por tipo | `src/pages/eventos.js` |
| Crear evento (página en blanco) | Se describe el evento con texto libre; al pulsar Crear se reparte en nombre, fecha, tipo, personas, presupuesto total (personas × € por persona), temática, lugar, checklist con fechas y proveedores por contratar; revisión editable antes de crear. Con IA si está configurada (`ANTHROPIC_API_KEY` en Vercel) y, si no, con un análisis básico sin IA | `src/components/newEventDialog.js`, `src/lib/brief.js`, `api/analizar-evento.js` |
| Crear evento (formulario) | Plantilla por tipo (boda, corporativo, cumpleaños, conferencia) con tareas y fechas calculadas; preguntas de presupuesto y temática | `src/components/newEventDialog.js` Se llega con «Prefiero el formulario» |
| Editar | Lápiz en evento, tareas, proveedores, invitados, cronograma y documentos; eliminar con doble confirmación | `src/components/editDialog.js` |
| Qué te falta | Tareas vencidas o cercanas, proveedores imprescindibles sin contratar, invitados sin responder, presupuesto superado | `src/lib/domain.js` (analyse) |
| Checklist | Por evento y global, con filtros, responsable y estado | `src/pages/evento.js`, `src/pages/checklist.js` |
| Calendario | Vista mensual Apilado y Detalles, detalle del día y del mes | `src/pages/calendario.js` |
| Invitados | Nombre, apellidos, contacto, alergias; Asiste / No asiste / No contesta; buscador | `src/pages/evento.js` |
| Día del evento | Checklist de llegadas de los confirmados | `src/pages/evento.js` |
| Proveedores | Alta, estado, importe, pagado; avisos de proveedores imprescindibles sin cubrir | `src/pages/evento.js` |
| Presupuesto | Con o sin cantidad; gastado, porcentaje, lo que queda, pagado, pendiente, por invitado y desglose por categoría | `src/pages/evento.js` |
| Cronograma | Momentos del día ordenados por hora | `src/pages/evento.js` |
| Temática | Texto de la temática y subida de imágenes y PDF (moodboards, planos) | `src/pages/evento.js`, `src/services/files.js` |
| Documentos | Subida, categorías, importes, vista previa, descarga de un archivo, .zip con todo y listado .csv | `src/components/shareDialog.js` |
| Compartir por email / WhatsApp | Abre el correo o WhatsApp con el resumen escrito (sin adjuntar el archivo) | `src/components/shareDialog.js` |
| Invitación | Título, enlace personalizado, foto de portada, mensaje; el enlace abre la vista del invitado con su formulario | `src/pages/evento.js`, `src/pages/invitacion.js` |
| Zona de trabajo | Tablero Pendiente / En curso / Hecha, asignar responsable, fichas del equipo, filtro por persona | `src/pages/trabajo.js` |
| Planes | Los límites del plan elegido se aplican: eventos activos, invitados, Zona de trabajo desde Professional, Temática desde Individual | `src/config/constants.js`, `src/lib/domain.js` |
| Modo oscuro | Sigue el ajuste del dispositivo | `src/styles/01-tokens.css` |

Límite práctico de hoy: el navegador deja guardar unos 5 MB, así que caben pocas imágenes o documentos. Si se llena, la app lo avisa.

## Demostrativo (todavía simulado)

| Qué | Cómo está hoy | Qué hace falta |
|---|---|---|
| Guardado de datos | Solo en el navegador de cada persona | Base de datos (Supabase) |
| Respuestas de la invitación | El invitado puede abrir el enlace y responder, pero su respuesta se queda en su propio navegador y no llega a la organizadora | Base de datos + guardar las respuestas desde el servidor |
| Vista previa del enlace en WhatsApp | Simulada en pantalla | Página propia por invitación con etiquetas Open Graph (título y foto), servida desde Vercel |
| Análisis con IA al crear evento | Funciona en Vercel en cuanto se añade `ANTHROPIC_API_KEY`; sin ella se usa el análisis básico. La función `/api/analizar-evento` no pide login | Proteger la función con login (Supabase) y, si se quiere, limitar el uso por plan |
| Colaboradores | Se pueden añadir y asignar, pero no reciben nada ni pueden entrar | Login + invitaciones por correo + permisos |
| Chat interno | Los mensajes solo se ven en tu navegador | Base de datos en tiempo real |
| Compartir documentos con el equipo | Solo marca con quién está compartido | Login + almacenamiento de archivos con permisos |
| Cuenta y correo | Usuario local de ejemplo; el correo aparece bloqueado pero no hay registro real | Login (Supabase Auth) |
| Cambio de plan y prueba gratis | Se simula sin cobrar; la regla de una prueba por correo se aplica solo en este navegador | Stripe + comprobación en el servidor |
| Eliminar cuenta | Solo muestra el aviso | Login + borrado en el servidor conservando la huella del correo para las pruebas |
| Funciones listadas en los planes que aún no existen | Recordatorios automáticos, exportación a PDF, comparación de presupuestos, informes, códigos QR, acreditaciones, personal y turnos, roles y permisos, varios clientes, logotipo propio | Desarrollo nuevo, fase a fase |
| Datos de ejemplo | Tres eventos, un equipo y un chat de muestra | Se quitan al conectar la base de datos (o se dejan como evento de demostración) |
