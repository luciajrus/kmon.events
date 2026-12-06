# Organizador de eventos

App web para organizar cualquier evento sin olvidar ningún detalle: checklist por tipo de evento, invitados con invitación y confirmación, proveedores, presupuesto, cronograma, temática, documentos, calendario, zona de trabajo en equipo y cuenta con planes.

Es la versión web independiente del prototipo que diseñamos como artifact. El diseño, los colores y todas las funciones son los mismos. La copia original del prototipo está en `docs/prototipo/prototipo-artifact.html` como referencia.

> Estado actual: la app funciona completa en el navegador, con los datos guardados en ese mismo navegador. La base de datos, el login y los pagos están preparados pero todavía no conectados. Qué es real y qué es demostrativo está en [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md).

## Requisitos

- [Node.js](https://nodejs.org) 18 o superior (recomendado 20 o 22).
- Una cuenta de GitHub y otra de Vercel para publicarla.

## Ejecutarla en tu ordenador

```bash
npm install      # instala las dependencias (solo la primera vez)
npm run dev      # abre la app en http://localhost:5173 con recarga automática
```

Otros comandos:

```bash
npm run build    # genera la versión de producción en la carpeta dist/
npm run preview  # sirve esa versión en http://localhost:4173 para probarla
```

## Subirla a GitHub

1. Crea un repositorio vacío en GitHub (por ejemplo `organizador-de-eventos`), sin README.
2. En la carpeta del proyecto:

```bash
git init
git add .
git commit -m "Primera versión de la app web"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/organizador-de-eventos.git
git push -u origin main
```

## Publicarla en Vercel

Opción recomendada, desde la web:

1. Entra en [vercel.com/new](https://vercel.com/new) e importa el repositorio de GitHub.
2. Vercel detecta Vite solo. Comprueba que pone: Build Command `npm run build`, Output Directory `dist`.
3. Pulsa **Deploy**. En un minuto tendrás una dirección tipo `organizador-de-eventos.vercel.app`.
4. A partir de ahí, cada `git push` a `main` publica una versión nueva automáticamente, y cada rama tiene su propia vista previa.

Opción por terminal: `npm i -g vercel`, luego `vercel` en la carpeta del proyecto y `vercel --prod` para publicar.

Para comprobar que las funciones de servidor van bien tras publicar, abre `https://TU-DOMINIO/api/health`.

## Estructura del proyecto

```
index.html                 Estructura de la página (barra superior, menú y diálogos)
public/                    Archivos estáticos (icono)
api/                       Funciones de servidor de Vercel (/api/health y /api/analizar-evento)
src/
  main.js                  Punto de entrada: carga estilos, datos y conecta la interfaz
  app/
    router.js              Pinta la página actual y gestiona el menú lateral
    events.js              Clics, cambios y formularios de toda la app
  pages/                   Una página por archivo
    inicio.js, eventos.js, calendario.js, checklist.js, trabajo.js, cuenta.js,
    evento.js (ficha del evento y sus pestañas), invitacion.js (vista del invitado)
  components/              Piezas reutilizables y diálogos
    ui.js, icons.js, editDialog.js, newEventDialog.js, shareDialog.js, previewDialog.js
  config/constants.js      Plantillas por tipo de evento, colores y planes con sus límites
  data/seed.js             Datos de ejemplo
  lib/
    domain.js              Lógica de negocio (lo que falta, progreso, planes, invitaciones)
    format.js              Formato de fechas, dinero y textos
  services/
    storage.js             Dónde se guardan los datos (hoy el navegador)
    persistence.js         Carga y guardado de eventos, equipo y usuario
    files.js               Subida de archivos e imágenes
    auth.js                Registro, acceso y baja con Supabase
    supabase.js            Cliente de Supabase (solo si hay claves)
    account.js             Datos del usuario que ha entrado
    subscriptions.js       Pagos y suscripciones (preparado, sin conectar)
  state/store.js           Estado compartido de la app
  styles/                  Estilos separados por zona, cargados en orden desde index.css
docs/
  FUNCIONALIDADES.md       Qué es real y qué es demostrativo
  ARQUITECTURA.md          Cómo está montada y cómo conectar base de datos, login y pagos
  prototipo/               Copia del prototipo original
CLAUDE.md                  Instrucciones para trabajar el proyecto con Claude Code
```

## Trabajar con Claude Code

Abre la carpeta del proyecto (o el repositorio de GitHub) en Claude Code. El archivo `CLAUDE.md` le explica cómo está organizado y las reglas acordadas, por ejemplo que no se cambie el diseño sin consultarte.
