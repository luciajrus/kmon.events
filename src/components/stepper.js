// Selector de números con flechas (▲ ▼), sin teclado: por ejemplo, el número de acompañantes.
// stepper(id, valor, máximo) devuelve el HTML; el valor se lee como el de cualquier input (#id).
import { esc } from '../lib/format.js';

export const stepper = (id, v, max = 20, label = '') =>
  `<span class="stp"><input id="${id}" class="stp-v" type="number" min="0" max="${max}" value="${esc(String(Math.max(0, Math.min(max, +v || 0))))}" readonly inputmode="none" tabindex="-1"${label ? ` aria-label="${esc(label)}"` : ''}><span class="stp-b"><button type="button" data-stp="${id}:1" aria-label="Uno más">▲</button><button type="button" data-stp="${id}:-1" aria-label="Uno menos">▼</button></span></span>`;

export function init() {
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-stp]');
    if (!b) return;
    ev.preventDefault();
    const [id, d] = b.dataset.stp.split(':');
    const i = document.getElementById(id);
    if (!i) return;
    const n = Math.max(0, Math.min(+i.max || 20, (+i.value || 0) + +d));
    i.value = n;
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
