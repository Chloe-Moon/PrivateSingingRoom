// 카라오켕 앱 진입점: 화면 전환(해시 라우터), 슬라이더 연결, 화면별 애니메이션 루프
import { $, $$, on } from './util.js';
import * as audio from './audio.js';
import * as home from './views/home.js';
import * as mic from './views/mic.js';
import * as room from './views/room.js';
import * as result from './views/result.js';
import * as library from './views/library.js';

const VIEWS = { home, mic, room, result, library };
const TITLES = { home: '카라오켕 · 집에서 혼자 부르는 노래방', mic: '마이크 설정 · 카라오켕', room: '노래방 · 카라오켕', result: '녹음 결과 · 카라오켕', library: '내 녹음함 · 카라오켕' };
let cur = null;

// ----- 효과 슬라이더: data-k 가 붙은 모든 range 를 오디오 값과 묶어요 -----
function bindSliders() {
  $$('input[type=range][data-k]').forEach(inp => {
    const [, mn, mx, sp] = audio.SL[inp.dataset.k];
    Object.assign(inp, { min: mn, max: mx, step: sp });
    inp.value = audio.V[inp.dataset.k];
    inp.addEventListener('input', () => audio.setValue(inp.dataset.k, inp.value));
  });
  $$('output[data-o]').forEach(o => { o.textContent = audio.SL[o.dataset.o][4](audio.V[o.dataset.o]); });
}
on('fx:value', ({ k, v }) => {
  $$(`input[data-k="${k}"]`).forEach(i => { if (+i.value !== v) i.value = v; });
  $$(`output[data-o="${k}"]`).forEach(o => { o.textContent = audio.SL[k][4](v); });
});

// ----- 라우터 -----
function route() {
  const name = (location.hash.replace(/^#\/?/, '').split(/[?/]/)[0]) || 'home';
  const next = VIEWS[name] ? name : 'home';
  if (next === cur) return;
  if (cur) { VIEWS[cur].leave?.(); $(`[data-view="${cur}"]`).hidden = true; }
  if (next === 'library' || next === 'result') room.pauseMusic();
  cur = next;
  $(`[data-view="${cur}"]`).hidden = false;
  $$('[data-nav]').forEach(a => (a.dataset.nav === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.title = TITLES[cur];
  window.scrollTo({ top: 0, behavior: 'instant' });
  VIEWS[cur].enter?.();
}

function loop() {
  requestAnimationFrame(loop);
  VIEWS[cur]?.frame?.();
}

Object.values(VIEWS).forEach(v => v.init?.());
bindSliders();
addEventListener('hashchange', route);
route();
loop();
