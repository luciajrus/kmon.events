// Página de presentación: lo que ve quien entra en la web sin cuenta, antes del registro o el acceso.
// El texto de ejemplo se puede cambiar: lo ordena el mismo análisis que al crear un evento (src/lib/brief.js), sin enviar nada.
import { PLANS, TODAY } from '../config/constants.js';
import { analyzeBrief } from '../lib/brief.js';
import { d, esc, fmt } from '../lib/format.js';

const EJEMPLO = 'Cumpleaños de mi madre el 18 de abril a las 21:00 en Valencia. Seremos 40, a 35 € por persona. Necesito catering, música y una tarta. El sitio ya está reservado.';
const VER = 6; // tareas que se enseñan

const marca = '<span class="bw"><i class="kk"></i>·mon</span><span class="be">events</span>';
const dia = (x, o) => x.toLocaleDateString('es-ES', { timeZone: 'UTC', ...o });

// Qué sale del texto: datos del evento, tareas con fecha y proveedores por contratar.
function resultado(text) {
  if (text.trim().length < 4) return '<p class="po-vacio">Escribe qué celebras, qué día y cuántos seréis.</p>';
  const r = analyzeBrief(text),
    f = r.date ? d(r.date) : null,
    datos = [f && dia(f, { weekday: 'long', day: 'numeric', month: 'long' }) + (r.hora ? ', ' + r.hora : ''), r.place, r.guests > 0 && r.guests + ' personas', r.budget > 0 && fmt(r.budget)].filter(Boolean),
    cuando = t => {
      if (!f) return '';
      const x = new Date(Math.max(+f - t.daysBefore * 864e5, +TODAY));
      return dia(x, { day: 'numeric', month: 'short' });
    },
    resto = r.tasks.length - VER;
  return `<h2>${esc(r.name)}</h2>${datos.length ? `<p class="po-datos">${datos.map(esc).join(' · ')}</p>` : ''}
  <ul class="po-tareas">${r.tasks.slice(0, VER).map(t => `<li class="${t.done ? 'hecha' : ''}"><span>${esc(t.t)}</span><em>${t.done ? 'Hecho' : esc(cuando(t))}</em></li>`).join('')}</ul>
  ${resto > 0 ? `<p class="po-mas">y ${resto} ${resto === 1 ? 'tarea' : 'tareas'} más</p>` : ''}${r.vendors.length ? `<p class="po-falta"><b>Falta contratar:</b> ${r.vendors.map(esc).join(', ')}</p>` : ''}`;
}

// Solo los límites reales de cada plan; lo que todavía no existe no se anuncia aquí.
const limites = p => [p.ev === Infinity ? 'Eventos ilimitados' : p.ev === 1 ? '1 evento' : p.ev + ' eventos', p.guests === Infinity ? 'invitados ilimitados' : 'hasta ' + p.guests + ' invitados', p.team && p.team + ' personas en tu equipo'].filter(Boolean).join(', ');
const precio = p => p.price ? p.price.toLocaleString('es-ES', { minimumFractionDigits: 2 }) + ' €<small> al mes</small>' : 'Gratis';

const crear = t => `<button type="button" class="btn po-crear" data-portada="crear">${t}</button>`;

export const pPortada = () => `<div class="po">
<header class="po-top"><div class="brandmark" role="img" aria-label="K·mon events">${marca}</div><nav><a href="#precios">Precios</a><button type="button" class="po-link" data-portada="entrar">Entrar</button>${crear('Crear cuenta')}</nav></header>
<section class="po-hero">
  <h1><span>Cuéntanos qué celebras.</span> <span>Te decimos qué falta.</span></h1>
  <div class="po-demo">
    <div><label for="poTxt">Pruébalo con tu evento</label><textarea id="poTxt" class="hoja" maxlength="2000" spellcheck="false">${esc(EJEMPLO)}</textarea>${crear('Crear cuenta gratis')}</div>
    <div class="po-res" id="poRes" aria-live="polite">${resultado(EJEMPLO)}</div>
  </div>
</section>
<section class="po-banda"><h2>Todos tus eventos, por fechas</h2>
  <picture><source media="(max-width:700px)" srcset="/portada/inicio-movil.webp" width="780" height="1458"><img src="/portada/inicio.webp" width="1912" height="1424" loading="lazy" alt="Inicio de K·mon events: línea de tiempo con dos eventos, tareas atrasadas y lo siguiente"></picture></section>
<section class="po-inv"><div><h2>Invita con un enlace</h2><p>Tus invitados responden desde el móvil, sin crear cuenta. Su respuesta llega sola a tu lista.</p></div>
  <img src="/portada/invitacion.webp" width="780" height="1412" loading="lazy" alt="Invitación a una boda en el móvil, con los botones Sí, asistiré y No podré ir"></section>
<section class="po-din"><h2>Lo que has contratado, lo que has pagado y lo que queda</h2>
  <picture><source media="(max-width:700px)" srcset="/portada/presupuesto-movil.webp" width="720" height="1044"><img src="/portada/presupuesto.webp" width="1736" height="628" loading="lazy" alt="Presupuesto de una boda: 25.800 € contratados de 32.000 €"></picture></section>
<section class="po-pre" id="precios"><h2>Precios</h2>
  <ul>${PLANS.map(p => `<li><b>${esc(p.n)}</b><span>${limites(p)}</span><strong>${precio(p)}</strong></li>`).join('')}</ul>
  <p>Puedes probar un plan de pago 7 días gratis, una sola vez.</p></section>
<footer class="po-pie"><div class="brandmark" aria-hidden="true">${marca}</div>${crear('Crear cuenta gratis')}<small>© ${new Date().getFullYear()} Kmon</small></footer>
</div>`;

// onGo('crear' | 'entrar') abre el registro o el acceso; con el botón Atrás se vuelve aquí.
export function showPortada(onGo) {
  const pinta = () => {
    document.body.classList.add('authview');
    const m = document.getElementById('main');
    m.innerHTML = pPortada();
    scrollTo(0, 0);
    m.querySelectorAll('[data-portada]').forEach(b => b.addEventListener('click', () => {
      history.pushState({ acceso: 1 }, '');
      scrollTo(0, 0);
      onGo(b.dataset.portada);
    }));
    const t = document.getElementById('poTxt');
    let w;
    t.addEventListener('input', () => {
      clearTimeout(w);
      w = setTimeout(() => { document.getElementById('poRes').innerHTML = resultado(t.value); }, 250);
    });
  };
  // Solo se vuelve a la portada mientras se ve el registro o el acceso, nunca con la app abierta.
  addEventListener('popstate', () => {
    if (!location.hash && document.body.classList.contains('authview') && !document.querySelector('.po')) pinta();
  });
  pinta();
}
