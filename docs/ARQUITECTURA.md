# Arquitectura

## Cómo funciona hoy

- **Vite + JavaScript moderno (módulos ES), sin framework.** El código del prototipo se ha separado en módulos sin reescribir la lógica, para que la app se vea y se comporte exactamente igual.
- **Página única.** `index.html` tiene la barra superior, el menú lateral y los diálogos. `src/app/router.js` pinta en `<main>` la página que toca según `S.page`.
- **Estado compartido.** `src/state/store.js` exporta `S`, un objeto con el estado de la interfaz (página, evento abierto, pestaña, filtros) y los datos de equipo, chat y usuario. Los eventos viven en `EVENTS` (`src/data/seed.js`), que se rellena con lo guardado al arrancar.
- **Eventos de la interfaz.** `src/app/events.js` escucha clics, cambios y formularios de toda la app usando atributos `data-*` (por ejemplo `data-tab`, `data-edit`, `data-plan`). Tras cada cambio se guarda y se vuelve a pintar.
- **Guardado.** `src/services/persistence.js` carga y guarda en tres claves: `ev-proto3` (eventos), `ev-team` (equipo y chat) y `ev-user` (usuario y plan). Todo pasa por `src/services/storage.js`.
- **Rutas.** Con cuenta, la invitación pública es `/i/<código>/<final-del-enlace>`: `vercel.json` la manda a `api/invitacion.js`, que devuelve la app con las etiquetas Open Graph del evento; la página carga la invitación y envía la respuesta por esa misma función (sin acceso a la base de datos). En modo demostración la vista del invitado se abre con `#slug-de-la-invitacion` (o `#invitacion-N`). `vercel.json` sirve `index.html` en cualquier ruta, para poder usar rutas limpias más adelante.

## Registro y datos por usuario (hecho, 2026-12-06)

- `src/services/supabase.js` crea el cliente solo si existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Sin ellas la app funciona como antes (modo demostración).
- `src/main.js` comprueba la sesión: sin sesión pinta `src/pages/acceso.js` (crear cuenta, entrar, revisa tu correo, recuperar contraseña, contraseña nueva); con sesión carga los datos del usuario y arranca la app.
- `src/services/storage.js` en modo nube guarda cada clave (`ev-proto3`, `ev-team`, `ev-user`) en la tabla `app_data` del usuario. Al entrar se cargan en memoria y cada cambio se sube medio segundo después. Así las páginas no han cambiado.
- Sin conexión (2026-12-10): además se guarda una copia por cuenta en el dispositivo (`src/services/localCopy.js`, IndexedDB `kmon-sin-conexion`, con localStorage de respaldo). Cada clave queda «pendiente» hasta que la nube la confirma; si falla, se reintenta (3 s, 10 s, 30 s y cada minuto) y al recibir el evento `online`. Al entrar, lo pendiente del dispositivo gana a la nube (por clave, la última escritura gana). Sin conexión se entra con la sesión guardada aunque haya caducado (`getSession` en `src/services/auth.js`); Supabase la renueva al volver. Al cerrar sesión con todo subido se borra la copia del dispositivo. Los eventos compartidos y «Equipos en los que colaboras» también se guardan en el dispositivo (`writeLocal`). La web en sí la guarda el service worker `/sw.js`, que se genera al compilar a partir de `src/offline/sw.js` con la lista de archivos de esa versión (página: primero internet; archivos: copia guardada; nunca `/api`, `/i/` ni Supabase).
- `src/services/account.js` aplica el perfil: el correo sale de la cuenta, nombre y empresa de `profiles`, y la prueba usada de `trial_emails`.
- Base de datos: `supabase/esquema.sql` (tablas `profiles`, `app_data`, `trial_emails`; funciones `prueba_usada` y `usar_prueba`; disparadores que crean el perfil al registrarse y que impiden cambiar el correo). Todas las tablas tienen RLS: cada usuario solo ve lo suyo.
- `api/eliminar-cuenta.js` borra la cuenta con la clave secreta del servidor y guarda antes la huella del correo.

## Siguientes pasos con Supabase

Supabase da base de datos Postgres, login por correo y almacenamiento de archivos, y funciona bien con Vercel. Orden sugerido:

1. ~~Login~~ (hecho).
2. **Tablas por entidad** (cuando haga falta compartir eventos entre usuarios; hoy cada usuario guarda sus datos en `app_data`):
   - `profiles` (id = usuario, nombre, empresa, plan, trial_used_at, trial_plan)
   - `trial_emails` (hash del correo, fecha, plan): se conserva aunque se borre la cuenta, para que no se repita la prueba gratis
   - `events` (id, owner_id, nombre, tipo, fecha, lugar, invitados previstos, has_budget, budget, tema, título y slug de invitación, mensaje, portada)
   - `tasks` (event_id, texto, área, fecha límite, estado, responsable)
   - `vendors` (event_id, nombre, categoría, estado, importe, pagado)
   - `guests` (event_id, nombre, apellidos, teléfono, email, asistencia, acompañantes, menú, llegada, vía enlace, nota)
   - `schedule_items`, `files` (temática y documentos, con ruta en Supabase Storage), `team_members`, `messages`, `document_shares`
3. **Sustituir el guardado**: cambiar `persistence.js` para leer y escribir en esas tablas. El resto de la app usa `EVENTS` y `S`, así que las páginas apenas cambian.
4. **Archivos**: subir temática y documentos a Supabase Storage en lugar de guardarlos dentro de los datos.
5. **Invitaciones reales**: hecho (2026-12-07) con `api/invitacion.js` y las tablas `invitaciones` y `respuestas_invitacion` (ver `supabase/esquema.sql`, apartado 6).
6. **Equipo y chat**: invitaciones por correo hechas (`api/equipo.js`, tabla `equipo_invitaciones`: quien se une ve sus tareas a través del servidor, solo lectura). Falta: que los colaboradores cambien sus tareas (hay que sacar las tareas de `app_data` a una tabla propia con permisos por miembro, porque hoy cada cuenta guarda todos sus eventos en una sola fila y la última en guardar gana), permisos por evento y chat en tiempo real (Supabase Realtime).

## Suscripciones con Stripe

- Los planes y límites están en `src/config/constants.js` (`PLANS`). Los límites ya se aplican en la app con `PL()` y `rank()` (`src/lib/domain.js`).
- Crear en Stripe los productos Individual (9,99 €), Professional (24,99 €) y Agency (59,99 €) con prueba de 7 días.
- `src/services/subscriptions.js`: abrir Stripe Checkout.
- `api/stripe-webhook.js` (por crear): recibe los avisos de Stripe y actualiza el plan en `profiles`.
- La regla de una sola prueba por correo se comprueba en el servidor contra `trial_emails` antes de crear la prueba.
- Guardar la huella del correo tras borrar la cuenta es un tratamiento de datos: conviene confirmarlo con un asesor (RGPD) y explicarlo en las condiciones de uso.

## Variables de entorno

Ver `.env.example`. Las que empiezan por `VITE_` llegan al navegador; las demás solo deben usarse en `api/`. Se configuran en Vercel en Project Settings > Environment Variables.

## Posible migración a un framework

Si la app crece mucho, se puede pasar a React o Next.js página a página. No es necesario para conectar base de datos, login ni pagos.
