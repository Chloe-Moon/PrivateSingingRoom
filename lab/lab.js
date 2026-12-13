// UI 실험실: 서비스 CSS/데이터로 부품을 그려요. 서비스 화면 코드(views/*)는 불러오지 않아요.
import { $, $$, esc, toast, ICON } from '../assets/js/util.js';
import { settings } from '../assets/js/settings.js';
import * as audio from '../assets/js/audio.js';

// ---- 색 ----
const TOK = ['--ink', '--muted', '--muted2', '--bg', '--blue', '--violet', '--pink', '--indigo', '--g', '--g3'];
const cs = getComputedStyle(document.documentElement);
$('#swatches').innerHTML = TOK.map(t => `<div class="swatch"><i style="background:var(${t})"></i><span>${t}<br>${esc(cs.getPropertyValue(t).trim().slice(0, 28))}</span></div>`).join('');

// ---- 탭/프리셋 ----
$('#demoTabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) $$('#demoTabs [role=tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); });
function presetBtns(el, sel, onPick) {
  const draw = s => { el.innerHTML = audio.PRESETS.map(([n], i) => `<button type="button" data-p="${i}" aria-pressed="${i === s}">${n}</button>`).join(''); };
  draw(sel);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; draw(+b.dataset.p); if (onPick) onPick(+b.dataset.p); });
}
presetBtns($('#demoPresets'), 1);

// ---- 입력 ----
$('#demoRange').addEventListener('input', e => { $('#demoOut').textContent = e.target.value + '%'; });
$('#demoMeter').innerHTML = [40, 70, 55, 90, 65, 100, 75, 50, 85, 60, 95, 45, 70, 55].map((h, i) => `<span class="eq" style="height:${h}%;animation-delay:-${(i * .13).toFixed(2)}s"></span>`).join('');

// ---- 무대 ----
$('#demoViz').innerHTML = Array.from({ length: 40 }, (_, i) => `<span class="eq" style="height:${25 + (i * 37) % 75}%;animation-delay:-${((i % 9) * .12).toFixed(2)}s"></span>`).join('');
$('#stageModes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) $('#demoStage').dataset.mode = b.dataset.m; });
let recOn = false, recT = 0, recS = 0;
$('#demoRec').addEventListener('click', () => {
  recOn = !recOn;
  $('#demoRec').classList.toggle('on', recOn); $('#demoRec').classList.toggle('pulse', recOn);
  $('#demoTime').classList.toggle('on', recOn);
  $('#demoHint').textContent = recOn ? '녹음 중이에요' : '녹음 버튼을 누르면 시작돼요';
  clearInterval(recT); recS = 0; $('#demoTime').textContent = '00:00';
  if (recOn) recT = setInterval(() => { recS++; $('#demoTime').textContent = `00:${String(recS % 60).padStart(2, '0')}`; }, 1000);
});

// ---- 목록 ----
const SONGS = [
  ['노래 제목 (MR)', '가수 이름 · 반주 채널', 'linear-gradient(135deg,#2563EB,#7C3AED)', '+ 예약'],
  ['아주 긴 노래 제목이 들어가면 말줄임표로 잘려요 (여자 키 MR, 가사 있음)', '반주 채널 · 유튜브', 'linear-gradient(135deg,#7C3AED,#DB2777)', '예약됨'],
  ['내 MP3 파일', '내 MP3', 'linear-gradient(135deg,#22D3EE,#6366F1)', '부르는 중'],
];
$('#demoSongs').innerHTML = SONGS.map(([t, s, bg, add], i) => `<div class="song lift"><span class="cv" style="background:${bg}"></span><div class="tx"><b>${t}</b><span>${s}</span></div>
  <button type="button" class="btn btn-line btn-sm" ${i ? 'disabled' : ''}>${add}</button><button type="button" class="btn gbtn btn-sm">부르기</button></div>`).join('');
const UP = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
$('#demoQueue').innerHTML = ['노래 제목 A', '노래 제목 B', '노래 제목 C'].map((t, i) => `<div class="q-item"><span class="no">${i + 1}</span><span class="tt">${t}</span>${i ? `<button class="icon-btn" aria-label="위로">${UP}</button>` : ''}<button class="icon-btn" aria-label="취소">${ICON.x}</button></div>`).join('');
$('#demoRecs').innerHTML = [['노래 제목 - 12월 13일', '3분 42초 · 노래방 · 오늘', true], ['노래 제목 A - 12월 12일', '4분 05초 · 발라드 · 어제 · 목소리만', false]]
  .map(([t, m, p]) => `<div class="glass lift rec-item${p ? ' playing' : ''}"><button class="pb" aria-label="재생">${p ? ICON.pause : ICON.play}</button><div class="tx"><b>${t}</b><span>${m}</span><div class="prog"><div style="width:${p ? 35 : 0}%"></div></div></div><div class="ac"><button class="btn btn-ghost">내려받기</button><button class="btn btn-del">지우기</button></div></div>`).join('');

// ---- 분위기 패널 (소리 연결 없음) ----
const FX = { ...audio.DEF, ...audio.PRESETS[1][2] };
let openG = 1;
function drawGroups() {
  $('#fxGroups').innerHTML = audio.GROUPS.map(([t, d, ks, exp], i) => `<div class="grp${i === openG ? ' open' : ''}" data-g="${i}">
    <button type="button" aria-expanded="${i === openG}"><b>${t}${exp ? '<span class="exp">실험적</span>' : ''}</b><span class="sum">${ks.slice(0, 2).map(k => audio.SL[k][4](FX[k])).join(' · ')}</span></button>
    <div class="body"><div><div class="inner"><p>${d}</p>${ks.map(k => { const [n, mn, mx, sp, f] = audio.SL[k]; return `<label class="sl"><span>${n}<output>${f(FX[k])}</output></span><input type="range" min="${mn}" max="${mx}" step="${sp}" value="${FX[k]}" data-fx="${k}"></label>`; }).join('')}</div></div></div></div>`).join('');
}
presetBtns($('#fxPresets'), 1, i => { Object.assign(FX, audio.DEF, audio.PRESETS[i][2]); $('#fxDesc').textContent = audio.PRESETS[i][1]; drawGroups(); });
$('#fxDesc').textContent = audio.PRESETS[1][1];
drawGroups();
$('#fxGroups').addEventListener('click', e => {
  const b = e.target.closest('.grp > button'); if (!b) return;
  const g = +b.parentElement.dataset.g; openG = openG === g ? -1 : g;
  $$('#fxGroups .grp').forEach((el, i) => el.classList.toggle('open', i === openG));
});
$('#fxGroups').addEventListener('input', e => {
  const k = e.target.dataset.fx; if (!k) return;
  FX[k] = +e.target.value;
  e.target.previousElementSibling.querySelector('output').textContent = audio.SL[k][4](FX[k]);
});

// ---- 통계 ----
$('#demoWeek').innerHTML = ['월', '화', '수', '목', '금', '토', '일'].map((n, i) => `<div><i class="${i >= 3 && i <= 5 ? 'on' : ''}${i === 5 ? ' today' : ''}"></i><span>${n}</span></div>`).join('');

// ---- 토스트 / 모션 ----
$('#toastBtn').addEventListener('click', () => toast('예약했어요: 노래 제목 (MR)'));
$('#toastLong').addEventListener('click', () => toast('마이크 권한이 거부됐어요. 주소창 왼쪽 자물쇠 아이콘에서 마이크를 "허용"으로 바꾼 뒤 다시 눌러 주세요.', 5000));
$('#replay').addEventListener('click', () => {
  $$('#labMain .up').forEach(el => { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); });
});

// ---- 보기 옵션 ----
$('#optMotion').addEventListener('change', e => document.body.classList.toggle('no-motion', e.target.checked));
$('#optWire').addEventListener('change', e => document.body.classList.toggle('wire', e.target.checked));
$('#optNarrow').addEventListener('change', e => { $('#labMain').style.maxWidth = e.target.checked ? '390px' : ''; });

// ---- 실시간 오디오 ----
$('#liveMeter').innerHTML = '<span></span>'.repeat(24);
presetBtns($('#livePresets'), settings.preset, i => audio.applyPreset(i));
$$('input[type=range][data-k]').forEach(inp => {
  const [, mn, mx, sp] = audio.SL[inp.dataset.k];
  Object.assign(inp, { min: mn, max: mx, step: sp });
  inp.value = audio.V[inp.dataset.k];
  inp.addEventListener('input', () => audio.setValue(inp.dataset.k, inp.value));
});
$('#liveMic').addEventListener('click', async () => {
  if (audio.micOn()) { audio.stopMic(); $('#liveMic').textContent = '마이크 켜기'; $('#liveInfo').textContent = '꺼져 있어요'; return; }
  try {
    await audio.startMic();
    $('#liveMic').textContent = '마이크 끄기';
    $('#liveInfo').textContent = `${audio.mic.label} · 지연 약 ${audio.latencyMs()}ms · 이어폰을 끼고 들어 보세요`;
  } catch (e) { $('#liveInfo').textContent = audio.micErrorText(e); }
});
const hist = new Array(24).fill(0);
let fr = 0;
(function loop() {
  requestAnimationFrame(loop);
  if (++fr % 3) return;
  hist.shift(); hist.push(audio.inputLevel());
  const bars = $('#liveMeter').children;
  for (let i = 0; i < 24; i++) bars[i].style.height = Math.max(12, hist[i] * 100) + '%';
})();
