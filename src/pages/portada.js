// Página de presentación: lo que ve quien entra en la web sin cuenta, antes del registro o el acceso.
// El texto de ejemplo se puede cambiar: lo ordena el mismo análisis que al crear un evento (src/lib/brief.js), sin enviar nada.
import { TODAY } from '../config/constants.js';
import { analyzeBrief } from '../lib/brief.js';
import { d, esc, fmt } from '../lib/format.js';

const EJEMPLO = 'Cumpleaños de mi madre el 18 de abril a las 21:00 en Valencia. Seremos 40, a 35 € por persona. Necesito catering, música y una tarta. El sitio ya está reservado.';
const VER = 4; // tareas que se enseñan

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

const crear = t => `<button type="button" class="btn po-crear" data-portada="crear">${t}</button>`;

export const pPortada = () => `<div class="po">
<header class="po-top"><div class="brandmark" role="img" aria-label="K·mon events">${marca}</div><nav><button type="button" class="po-link" data-portada="entrar">Entrar</button>${crear('Crear cuenta')}</nav></header>
<section class="po-hero">
  <h1><span>Cuéntanos qué celebras.</span> <span>Te decimos qué falta.</span></h1>
  <div class="po-demo">
    <div><label for="poTxt">Pruébalo con tu evento</label><textarea id="poTxt" class="hoja" maxlength="2000" spellcheck="false">${esc(EJEMPLO)}</textarea></div>
    <div class="po-res" id="poRes" aria-live="polite">${resultado(EJEMPLO)}</div>
    ${crear('Crear cuenta gratis')}
  </div>
</section>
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
