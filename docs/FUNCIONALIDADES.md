# Qué es real y qué es demostrativo

"Real" quiere decir que funciona de verdad. Hay dos modos:

- **Con Supabase conectado** (variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel): cada persona se registra con su correo y contraseña, entra en su propia cuenta y sus datos se guardan en la base de datos, así que los ve desde cualquier dispositivo. Una cuenta nueva empieza vacía, con una bienvenida.
- **Sin Supabase** (modo demostración): no se pide registro, se ven los datos de ejemplo y todo se guarda solo en ese navegador (localStorage).

## Funciona de verdad

| Zona | Qué hace | Archivo principal |
|---|---|---|
| Inicio | Próximo evento con cuenta atrás, lo urgente de todos los eventos y lo que toca en 14 días | `src/pages/inicio.js` |
| Página de presentación | Lo que ve quien entra sin cuenta: una pantalla con una prueba de su propio evento y botones para crear cuenta o entrar | `src/pages/portada.js` |
| Recorrido de bienvenida | La primera vez que entra una cuenta nueva se abre solo y pasa por todas las secciones, a golpe de Siguiente, con una boda de ejemplo, con fechas calculadas desde hoy y una frase corta al lado de cada botón y los lápices de editar marcados. Se puede saltar y repetir desde Mi cuenta. El ejemplo no se guarda ni cuenta para el plan; enseña también las zonas de planes de pago, diciendo cuál hace falta | `src/components/tour.js`, `src/data/ejemplo.js` |
| Eventos | Tarjetas de todos los eventos con su preparación, pendientes y gasto; filtro por tipo | `src/pages/eventos.js` |
| Crear evento (página en blanco) | Se describe el evento con texto libre; al pulsar Crear se reparte en nombre, categoría, fecha, hora, lugar, personas, presupuesto total (personas × € por persona), temática, checklist con las tareas predeterminadas de la categoría más lo que se pide (lo ya hecho sale marcado y lo descartado no sale) y proveedores por contratar; revisión editable antes de crear. Todo en el navegador, sin IA ni coste (decidido el 2027-01-02); frases de ejemplo en `tests/brief.test.js` (`npm test`) | `src/components/newEventDialog.js`, `src/lib/brief.js` |
| Crear evento (formulario) | Plantilla por tipo (boda, corporativo, cumpleaños, conferencia, cena, comida, fiesta, bautizo, comunión, despedida, otro) con hora opcional, con tareas y fechas calculadas; preguntas de presupuesto y temática | `src/components/newEventDialog.js` Se llega con «Prefiero el formulario» |
| Editar | Lápiz en evento, tareas, proveedores, invitados, cronograma y documentos; eliminar con doble confirmación | `src/components/editDialog.js` |
| Qué te falta | Tareas vencidas o cercanas, proveedores imprescindibles sin contratar, invitados sin responder, presupuesto superado | `src/lib/domain.js` (analyse) |
| Después del evento | Las tareas de preparación pendientes de un evento ya celebrado dejan de contar como atrasadas y salen "sin cerrar". En su Resumen se cierran con un desplegable (Hecha, No se hizo, Para después con otra fecha) o con "Dar todas por hechas", con Deshacer; también salen los pagos pendientes a proveedores contratados | `src/lib/domain.js` (sinCerrar, analyse), `src/pages/evento.js` (cierre) |
| Checklist | Por evento y global, con filtros, responsable y estado | `src/pages/evento.js`, `src/pages/checklist.js` |
| Calendario | Vista mensual Apilado y Detalles, semana y día; crear tareas (botón +) y moverlas de día arrastrándolas (ratón, o mantener pulsado en móvil) con Deshacer | `src/pages/calendario.js`, `src/app/gestures.js` |
| Eliminar evento | Desde Eventos: mantener pulsada la tarjeta, clic derecho o botón ⋯; pide confirmación y permite Deshacer | `src/pages/eventos.js`, `src/app/gestures.js` |
| Exportar resumen | Botón Exportar en la ficha del evento: PDF (vía imprimir), compartir/email y copiar como texto | `src/components/summaryDialog.js` |
| Invitados | Nombre, apellidos, contacto, alergias; Asiste / No asiste / No contesta; buscador | `src/pages/evento.js` |
| Importar invitados | Botón "Importar Excel o CSV" en la lista: lee .xlsx (primera hoja) y CSV (`,` `;` o tabulador, UTF-8 o Windows-1252), adivina las columnas (nombre, apellidos, teléfono, email, menú) y deja cambiarlas, enseña resumen y primeras filas antes de importar, respeta el límite del plan y se puede deshacer. No repite a nadie | `src/components/importDialog.js`, `src/lib/hojas.js` |
| Exportar invitados | Botón "Exportar PDF o Excel" en la lista: PDF con el estilo del resumen (a través de imprimir) y Excel .xlsx (nombre, apellidos, teléfono, email, asistencia, acompañantes, menú, nota, ha llegado; ordenado por apellidos, con filtros). El Excel se puede volver a importar | `src/components/guestExport.js` |
| Acompañantes y totales | Al importar se leen las columnas Acompañantes (número, +1, sí/no o sus nombres) y Asistencia. "Asisten" muestra el total de personas y debajo invitados + acompañantes; en Día del evento, al marcar a alguien se descuentan él y sus acompañantes. El número de acompañantes se elige con flechas ▲ ▼ (editar invitado y formulario de la invitación) | `src/pages/evento.js`, `src/components/stepper.js`, `src/components/importDialog.js` |
| Cena | Se dice si el evento incluye cena al crearlo, al editarlo o con "+ El evento incluye cena" en Invitados (para quitarla, Editar). Si la incluye, cada invitado que asiste tiene "Cena / No cena" (se cambia con un toque) en la Lista y en Día del evento (por defecto se queda; sus acompañantes van con él), hay un total de personas que se quedan a cenar y el dato sale en las exportaciones, el resumen y la importación. | `src/pages/evento.js`, `src/lib/domain.js` (cenan) |
| Eliminar varios invitados | Botón "Seleccionar" junto al buscador: casillas, Seleccionar todos (los que se ven con la búsqueda), Eliminar con confirmación y Deshacer | `src/pages/evento.js`, `src/app/events.js` |
| Sin invitados repetidos | Al importar y al responder por el enlace se busca si la persona ya está: mismo email, mismo teléfono (solo cifras, sin +34/0034) o mismo nombre y apellidos sin tildes ni mayúsculas. Email o teléfono solo cuentan si el nombre de pila encaja (una pareja que comparte teléfono no se junta). Si ya está, se actualiza en vez de duplicarla | `src/lib/domain.js` (findGuest, applyRsvp) |
| Día del evento | Checklist de llegadas de los confirmados | `src/pages/evento.js` |
| Proveedores | Alta, estado (Por contactar, Presupuesto pedido, Presupuesto recibido, Contratado, Descartado), importe, pagado, persona de contacto, teléfono, email y notas (se abren al pulsar el nombre); avisos de proveedores imprescindibles sin cubrir | `src/pages/evento.js` |
| Presupuesto | Con o sin cantidad; contratado, porcentaje, lo que queda, pagado, pendiente, contratado por invitado (frente al previsto) y desglose por categoría; lo presupuestado sin contratar va aparte (la oferta más barata de cada categoría); pagos por proveedor (botón Pagado, apuntar pagos parciales y lo que falta por pagar) | `src/pages/evento.js` |
| Cronograma | Momentos del día ordenados por hora | `src/pages/evento.js` |
| Temática | Texto de la temática y subida de imágenes y PDF (moodboards, planos) | `src/pages/evento.js`, `src/services/files.js` |
| Documentos | Subida, categorías, importes, vista previa, descarga de un archivo, .zip con todo y listado .csv | `src/components/shareDialog.js` |
| Compartir por email / WhatsApp | Abre el correo o WhatsApp con el resumen escrito (sin adjuntar el archivo) | `src/components/shareDialog.js` |
| Invitación | Título, enlace personalizado, foto de portada con editor (grande o pequeña, ampliar y encuadrar), mensaje; "Copiar mensaje y enlace" copia el texto completo | `src/pages/evento.js`, `src/components/photoEditor.js` |
| Qué enseña y qué pide la invitación | Ocultar el lugar hasta confirmarlo (el servidor no lo envía), último día para responder (después el formulario se cierra, también en el servidor) y qué datos se piden: teléfono y email opcionales, obligatorios o no; acompañantes, alergias y mensaje se piden o no | `src/lib/invitacion.js` (lo usan la app y `api/invitacion.js`), `src/pages/evento.js`, `src/pages/invitacion.js` |
| Invitación sin cuenta (con Supabase) | Cada evento tiene un enlace `/i/<código>/<final>` que se abre sin registrarse; la respuesta se guarda en el servidor (`api/invitacion.js`, tabla `respuestas_invitacion`) y se pasa sola a la lista de invitados de la organizadora. Al pegar el enlace, WhatsApp muestra título, fecha, lugar y foto (etiquetas Open Graph servidas por la misma función) | `api/invitacion.js`, `src/services/invitaciones.js`, `src/pages/invitacion.js` |
| Zona de trabajo | Tablero Pendiente / En curso / Hecha, asignar responsable, fichas del equipo, filtro por persona | `src/pages/trabajo.js` |
| Eventos compartidos (con Supabase) | En Zona de trabajo > Equipo > Eventos compartidos, la organizadora elige con quién de su equipo comparte cada evento. Esas personas lo ven en Inicio, Eventos, Calendario y Checklist y lo editan; los cambios se suben a la tabla `eventos_compartidos` y se traen al abrir la app, al volver a la pestaña y cada 30 s. Solo la organizadora puede eliminarlo o dejar de compartirlo | `src/services/compartir.js`, `src/pages/trabajo.js`, `supabase/esquema.sql` (apartado 9) |
| Invitación al equipo (con Supabase) | Al añadir a alguien con email en Equipo, se crea una invitación con enlace `/equipo/<código>` y se envía por correo (si hay `RESEND_API_KEY` y `EMAIL_FROM`); también se puede copiar o mandar por WhatsApp o desde el correo propio. Al abrirlo, la persona crea su cuenta (ya confirmada, con el correo de la invitación) o entra con la suya y queda unida. La ficha enseña "Invitación enviada" o "Se ha unido al equipo". Quien se une ve en "Equipos en los que colaboras" (aviso en Inicio y Zona de trabajo) las tareas que le han asignado, solo para consultar | `api/equipo.js`, `src/services/equipo.js`, `src/components/teamInviteDialog.js`, `src/pages/colabora.js` |
| Planes | Los límites del plan elegido se aplican: eventos activos, invitados, Zona de trabajo desde Professional, Temática desde Individual | `src/config/constants.js`, `src/lib/domain.js` |
| Registro y acceso | Crear cuenta (nombre, correo, contraseña, aceptar condiciones), confirmar el correo, entrar, mantener la sesión iniciada, recuperar contraseña, cerrar sesión | `src/pages/acceso.js`, `src/services/auth.js` |
| Datos por usuario | Eventos, equipo, chat y ajustes de cada cuenta en la tabla `app_data` de Supabase | `src/services/storage.js`, `supabase/esquema.sql` |
| Correo fijo | El correo de registro no se puede cambiar (lo impide la base de datos) | `supabase/esquema.sql` |
| Prueba gratis única | Con cuenta, la base de datos guarda la huella del correo y no deja repetir la prueba, aunque se borre la cuenta | `supabase/esquema.sql`, `src/app/events.js` |
| Eliminar cuenta | Con cuenta, borra la cuenta y todos sus datos; el correo queda registrado para las pruebas gratis. Necesita `SUPABASE_SERVICE_ROLE_KEY` en Vercel | `api/eliminar-cuenta.js` |
| Base de datos siempre activa | Visitas automáticas tres veces al día para que Supabase no pause el proyecto gratis por falta de uso | `api/mantener-activa.js`, `vercel.json` |
| Modo oscuro | Sigue el ajuste del dispositivo | `src/styles/01-tokens.css` |

Límite práctico de hoy: el navegador deja guardar unos 5 MB, así que caben pocas imágenes o documentos. Si se llena, la app lo avisa.

## Demostrativo (todavía simulado)

| Qué | Cómo está hoy | Qué hace falta |
|---|---|---|
| Archivos (temática, documentos, portada) | Con cuenta se guardan dentro de los datos del usuario, lo que sirve para pocos archivos | Supabase Storage |
| Condiciones de uso y política de privacidad | La casilla del registro existe, pero todavía no hay textos legales que enlazar | Redactar los textos (RGPD) y enlazarlos |
| Invitación en modo demostración | Sin Supabase el enlace solo funciona en el mismo navegador y la respuesta no sale de él | Conectar Supabase (ya hecho en producción) |
| Análisis con IA al crear evento | Funciona en Vercel en cuanto se añade `ANTHROPIC_API_KEY`; sin ella se usa el análisis básico. La función `/api/analizar-evento` no pide login | Proteger la función con login (Supabase) y, si se quiere, limitar el uso por plan |
| Colaboradores | Ven y editan los eventos que se les comparten; si dos personas cambian el mismo evento a la vez, gana el último en guardar; el chat sigue siendo local | Edición en tiempo real y chat compartido (Supabase Realtime) |
| Correo automático de invitación al equipo | Sin `RESEND_API_KEY` y `EMAIL_FROM` no sale ningún correo: la app da el enlace para mandarlo a mano | Cuenta en Resend con un dominio propio verificado |
| Chat interno | Los mensajes solo se ven en tu navegador | Base de datos en tiempo real |
| Compartir documentos con el equipo | Solo marca con quién está compartido | Login + almacenamiento de archivos con permisos |
| Cambio de plan y prueba gratis | Se simula sin cobrar. Con cuenta, la regla de una prueba por correo ya se comprueba en la base de datos | Stripe |
| Funciones listadas en los planes que aún no existen | Recordatorios automáticos, exportación a PDF, comparación de presupuestos, informes, códigos QR, acreditaciones, personal y turnos, roles y permisos, varios clientes, logotipo propio | Desarrollo nuevo, fase a fase |
| Datos de ejemplo | Tres eventos, un equipo y un chat de muestra, solo en el modo demostración | Nada: las cuentas reales empiezan vacías |
