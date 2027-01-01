# CLAUDE.md

App web "Organizador de eventos" (Vite + JavaScript con módulos ES, sin framework). Interfaz y textos en español.

## Comandos

- `npm install`, `npm run dev` (http://localhost:5173), `npm run build` (sale en `dist/`), `npm run preview`.
- Despliegue: Vercel, configurado en `vercel.json`. Funciones de servidor en `api/`.

## Reglas acordadas con la dueña del proyecto

- No cambiar el diseño visual (colores, tipografías, estructura, textos de la interfaz) ni el funcionamiento sin consultarlo antes.
- No eliminar ni simplificar funciones existentes.
- Estilo actual (elegido el 2027-01-01 para que no parezca hecha con IA; `src/styles/01-tokens.css`, `23-mezcla.css`): fondo beige #F2EBDD, menú lateral chocolate #49352D, botones burdeos #7A2433. Títulos en Gabarito y texto en Figtree (variables `--ft` y `--fb`). Sin tarjetas ni cuadros de cifras: las secciones se separan con espacio y líneas finas, y no se ponen frases que expliquen cada página. Los colores de evento son una sola gama cálida que encaja con el beige y el burdeos (`PAL`): ni muy vivos ("queda infantil") ni muy apagados. Inicio: línea de tiempo (`src/components/timeline.js`), Atrasado, También falta y Lo siguiente. Eventos: un cartel por evento de su color (`evCol` en `src/lib/domain.js`). La ficha del evento es toda beige; su color solo sale en la fecha, la pestaña activa y las barras: nada de cabeceras de color. En ordenador el menú es una barra lateral fija; en móvil, el de 3 rayitas. Las variables siguen llamándose --lav/--pink por compatibilidad. El estilo anterior (Tierra, Cormorant Garamond) está en /mnt/project-files/copia-seguridad/antes-rediseno-mezcla-2027-01-01/.
- Marca (aprobada el 2026-12-07): nombre "K·mon events" (la K con la forma del logo vía máscara `public/kmon-k-forma.png`, "·mon" en Fredoka 600, "events" en Pinyon Script) arriba del menú, estilos en `src/styles/18-marca.css`. Icono: K burdeos en pintura mojada, solo como icono de la pestaña y del móvil (`public/kmon-k-512.png`, `public/icons/`, favicon.ico); dentro de la app solo aparece la K sin fondo (`public/kmon-k-sola.png`), centrada arriba en la parte marrón de la pantalla de acceso, con el texto y la lista de ejemplo debajo; encima del formulario de acceso va "K·mon events" grande. "events" en burdeos #B04A5C sobre el marrón.
- Orden del menú: Inicio, Eventos, Calendario, Checklist, Zona de trabajo; Mi cuenta abajo del todo.
- Zona de trabajo: Tareas, Chat, Documentos, Equipo. Invitados: Lista, Día del evento, Invitación (Asiste / No asiste / No contesta). La lista se puede importar de Excel/CSV (`src/components/importDialog.js`) y exportar a PDF o Excel (`src/components/guestExport.js`); nunca se repite a un invitado: `findGuest` en `src/lib/domain.js` (email, teléfono o nombre y apellidos normalizados).
- Cena: `e.cena` (1 si el evento la incluye) y `g.cena` en cada invitado (0 = no se queda; sin dato o 1 = se queda, con sus acompañantes). En la lista no se llenan las filas de botones: cubiertos "Cena / No cena" sin caja y un desplegable de asistencia. Solo lo marca la organizadora o su equipo: la invitación no lo pregunta (decidido por la dueña el 2027-01-02). Estilos en `src/styles/24-cena.css`.
- Invitación sin cuenta: enlace `/i/<código>/<final>` (código `e.invTok`, tabla `invitaciones`); el invitado solo habla con `api/invitacion.js`, que enseña lo de la tarjeta y guarda la respuesta en `respuestas_invitacion`; la app de la organizadora las pasa a su lista (`src/services/invitaciones.js`). Foto: editor en `src/components/photoEditor.js` (`invImg` recortada, `invImgSrc` original, `invFmt` grande/peque).
- Invitación al equipo: al añadir a alguien con email en Equipo, `api/equipo.js` crea la invitación (tabla `equipo_invitaciones`) y envía el correo con Resend (`RESEND_API_KEY`, `EMAIL_FROM`); enlace `/equipo/<código>` → acceso con la invitación encima → se une. Quien se une ve sus tareas en la página `colabora` ("Equipos en los que colaboras").
- Eventos compartidos: en Equipo, la organizadora marca con quién comparte cada evento (`e.share`, ids del equipo); se sube a la tabla `eventos_compartidos` (`e.shareId`) y quien lo recibe lo ve junto a los suyos con `e._shared` y lo edita (`src/services/compartir.js`). Los eventos con `_shared` nunca se guardan en los datos de quien los recibe, no cuentan para sus límites de plan y solo los elimina la organizadora.
- Calendario: vistas "Apilado" y "Detalles" (más Semana y Día); las tareas se crean con el botón "+" y se cambian de día arrastrando (`src/app/gestures.js`). Eliminar evento: mantener pulsada la tarjeta, clic derecho o ⋯, siempre con confirmación. Evitar nombres poco cuidados en la interfaz.
- Recorrido de bienvenida (`src/components/tour.js`, ejemplo en `src/data/ejemplo.js`): se abre solo la primera vez que entra una cuenta nueva y se repite desde Mi cuenta. Mientras dura (`S.tour`) los datos reales se apartan y no se guarda ni se sincroniza nada: cualquier servicio nuevo que lea o escriba en la base de datos a partir de `EVENTS`/`S.TEAM` tiene que respetar `S.tour`. Cada paso es un bocadillo muy corto pegado al botón que abre esa pantalla (pedido por la dueña: nada de instrucciones abajo, que enseñe todo lo que ofrece la web con frases de pocas palabras, sin contador, sin avanzar solo: la persona pulsa Siguiente o Saltar y con los lápices `data-edit` marcados); los botones se buscan por `data-page`, `data-tab`, `data-gmode`, `#newBtn` y `#burger`: conservarlos al rediseñar.
- Cuenta: el correo de registro no se puede cambiar; una sola prueba gratis de 7 días por correo, aunque se borre la cuenta. Planes en `src/config/constants.js`.

## Cómo está organizado

- `src/app/router.js` pinta la página según `S.page`; `src/app/events.js` gestiona todos los clics, cambios y formularios con atributos `data-*`.
- Las páginas (`src/pages/*.js`) devuelven HTML como texto. Todo valor que venga de datos debe pasar por `esc()` (`src/lib/format.js`).
- Estado: `S` en `src/state/store.js`; eventos en `EVENTS` (`src/data/seed.js`). Tras modificar datos, llamar a `save()` / `saveTeam()` / `saveUser()` y luego `render()`.
- Tareas: arrays `[texto, área, fecha, hecha(0/1), responsable, estado]`. Proveedores: `[nombre, categoría, estado, importe, pagado]`.
- Guardado vía `src/services/storage.js`: localStorage en modo demostración y tabla `app_data` de Supabase cuando hay cuenta. Registro y acceso con Supabase (`src/pages/acceso.js`, `src/services/auth.js`, `supabase/esquema.sql`), activos solo si existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Las cuentas nuevas empiezan vacías (decidido por la dueña), después del recorrido con un evento de ejemplo que no se guarda. Pagos: ver `docs/ARQUITECTURA.md`.
- Qué es real y qué es demostrativo: `docs/FUNCIONALIDADES.md` (actualizarlo al conectar cada pieza).
- Crear evento: por defecto página en blanco (`briefForm`) → revisión (`reviewForm`) → evento; el formulario clásico (`newForm`) sigue en el mismo diálogo. Análisis en `src/lib/brief.js`, SIN IA (decidido por la dueña el 2027-01-02; `api/analizar-evento.js` existe pero la app no lo llama): al tocarlo, añadir la frase a `tests/brief.test.js` y pasar `npm test`. Las categorías son las claves de `TPL` (`src/config/constants.js`), las mismas al crear y al editar. La hora del evento es la primera entrada del cronograma (`e.sched[0][0]`). Los eventos creados así guardan `need` (proveedores por contratar, sustituye a los de la plantilla) y `brief` (texto original).
- Estilos separados por zona en `src/styles/`, cargados en orden desde `index.css`; el orden importa.

## Comprobar cambios

Tras cambiar algo, `npm run build` y revisar la app en `npm run preview` en ancho de móvil (390 px) y de ordenador (1200 px), sin scroll horizontal y sin errores en consola.
