# Arquitectura

## Cómo funciona hoy

- **Vite + JavaScript moderno (módulos ES), sin framework.** El código del prototipo se ha separado en módulos sin reescribir la lógica, para que la app se vea y se comporte exactamente igual.
- **Página única.** `index.html` tiene la barra superior, el menú lateral y los diálogos. `src/app/router.js` pinta en `<main>` la página que toca según `S.page`.
- **Estado compartido.** `src/state/store.js` exporta `S`, un objeto con el estado de la interfaz (página, evento abierto, pestaña, filtros) y los datos de equipo, chat y usuario. Los eventos viven en `EVENTS` (`src/data/seed.js`), que se rellena con lo guardado al arrancar.
- **Eventos de la interfaz.** `src/app/events.js` escucha clics, cambios y formularios de toda la app usando atributos `data-*` (por ejemplo `data-tab`, `data-edit`, `data-plan`). Tras cada cambio se guarda y se vuelve a pintar.
- **Guardado.** `src/services/persistence.js` carga y guarda en tres claves: `ev-proto3` (eventos), `ev-team` (equipo y chat) y `ev-user` (usuario y plan). Todo pasa por `src/services/storage.js`.
- **Rutas.** La vista del invitado se abre con `#slug-de-la-invitacion` (o `#invitacion-N`). `vercel.json` sirve `index.html` en cualquier ruta, para poder usar rutas limpias más adelante.

## Siguiente paso recomendado: base de datos y login con Supabase

Supabase da base de datos Postgres, login por correo y almacenamiento de archivos, y funciona bien con Vercel. Orden sugerido:

1. **Login** (`src/services/auth.js`): registro e inicio de sesión por correo. El correo no se puede cambiar.
2. **Tablas** (propuesta inicial):
   - `profiles` (id = usuario, nombre, empresa, plan, trial_used_at, trial_plan)
   - `trial_emails` (hash del correo, fecha, plan): se conserva aunque se borre la cuenta, para que no se repita la prueba gratis
   - `events` (id, owner_id, nombre, tipo, fecha, lugar, invitados previstos, has_budget, budget, tema, título y slug de invitación, mensaje, portada)
   - `tasks` (event_id, texto, área, fecha límite, estado, responsable)
   - `vendors` (event_id, nombre, categoría, estado, importe, pagado)
   - `guests` (event_id, nombre, apellidos, teléfono, email, asistencia, acompañantes, menú, llegada, vía enlace, nota)
   - `schedule_items`, `files` (temática y documentos, con ruta en Supabase Storage), `team_members`, `messages`, `document_shares`
3. **Sustituir el guardado**: cambiar `persistence.js` para leer y escribir en esas tablas. El resto de la app usa `EVENTS` y `S`, así que las páginas apenas cambian.
4. **Archivos**: subir temática y documentos a Supabase Storage en lugar de guardarlos dentro de los datos.
5. **Invitaciones reales**: una función en `api/` que guarde las respuestas del formulario del invitado sin necesidad de que tenga cuenta, y una página por invitación con etiquetas Open Graph para la vista previa de WhatsApp.
6. **Equipo y chat**: invitaciones por correo, permisos por evento y chat en tiempo real (Supabase Realtime).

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
