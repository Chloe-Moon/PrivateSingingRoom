import { $ } from '../util.js';
import { settings } from '../settings.js';

export function init() {
  $('#homeBars').innerHTML = Array.from({ length: 32 }, (_, i) =>
    `<span class="eq" style="height:${30 + ((i * 41) % 70)}%;animation-delay:-${((i % 9) * 0.13).toFixed(2)}s"></span>`).join('');
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-start]');
    if (!a) return;
    e.preventDefault();
    location.hash = settings.setupDone ? '#/room' : '#/mic';
  });
}
