// 노래방: 무대(유튜브/MP3), 녹음, 다음 곡, 오른쪽 패널(노래 찾기 / 예약 / 분위기)
import { $, $$, esc, fmtTime, fmtTime2, on, toast, ICON } from '../util.js';
import { settings, saveSettings } from '../settings.js';
import * as audio from '../audio.js';
import * as yt from '../youtube.js';
import * as songs from '../songs.js';
import { startRecording, stopRecording, isRecording } from '../recorder.js';
import { logPractice } from '../stats.js';
import { setResult } from './result.js';

const stage = $('#stage'), mrEl = $('#mrEl');
let tab = 'find', openGroup = 1, fileUrl = null, songMap = new Map(), autoNextT = 0;

// ---------- 공용: 마이크 켜기 ----------
async function ensureMic() {
  if (audio.micOn()) return true;
  try { await audio.startMic(); return true; }
  catch (e) { toast(audio.micErrorText(e), 5000); return false; }
}

// ---------- 무대 ----------
async function playSong(song) {
  clearTimeout(autoNextT);
  const a = await audio.ensureAudio();
  a.ctx.resume();
  ensureMic();
  if (song.type === 'yt') {
    mrEl.pause();
    stage.dataset.mode = 'yt';
    try { await yt.load(song.vid, true); yt.setVolume(audio.V.mrVol); }
    catch (e) { $('#ytHost').innerHTML = `<div class="yt-msg"><p style="margin:0">${esc(e.message)}</p></div>`; }
  } else {
    yt.stop();
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = URL.createObjectURL(song.file);
    mrEl.src = fileUrl;
    stage.dataset.mode = 'file';
    $('#fileTitle').textContent = song.title;
    await audio.connectMediaElement(mrEl);
    mrEl.play().catch(() => {});
  }
  $('#transport').hidden = song.type !== 'file';
  renderNow();
}

function mrPlaying() {
  const c = songs.state.current;
  if (!c) return false;
  return c.type === 'yt' ? yt.isPlaying() : !mrEl.paused && !mrEl.ended;
}
function mrFromStartIfIdle() {
  const c = songs.state.current;
  if (!c || mrPlaying()) return;
  if (c.type === 'yt') { yt.seekStart(); yt.play(); }
  else { mrEl.currentTime = 0; mrEl.play().catch(() => {}); }
}
function mrPause() { mrEl.pause(); yt.pause(); }

function onSongEnded() {
  if (isRecording()) { finishRecording(); return; }
  const nx = songs.state.queue[0];
  if (nx) {
    toast(`곧 다음 곡: ${nx.title}`);
    autoNextT = setTimeout(() => songs.next(), 2500);
  }
}

// transport (MP3)
const setPlayIcon = () => { $('#mrPlay').innerHTML = mrEl.paused ? ICON.play : ICON.pause; $('#mrPlay').setAttribute('aria-label', mrEl.paused ? '반주 재생' : '반주 멈춤'); };
$('#mrPlay').addEventListener('click', async () => { await audio.connectMediaElement(mrEl); mrEl.paused ? mrEl.play() : mrEl.pause(); });
mrEl.addEventListener('play', setPlayIcon);
mrEl.addEventListener('pause', setPlayIcon);
mrEl.addEventListener('ended', () => { setPlayIcon(); onSongEnded(); });
mrEl.addEventListener('timeupdate', () => {
  $('#mrCur').textContent = fmtTime(mrEl.currentTime);
  if (mrEl.duration) $('#mrSeek').value = Math.round(mrEl.currentTime / mrEl.duration * 1000);
});
mrEl.addEventListener('loadedmetadata', () => { $('#mrDur').textContent = fmtTime(mrEl.duration); });
$('#mrSeek').addEventListener('input', e => { if (mrEl.duration) mrEl.currentTime = e.target.value / 1000 * mrEl.duration; });
setPlayIcon();
on('yt:state', s => { if (s === 0) onSongEnded(); });
on('yt:title', ({ id, title, channel }) => songs.updateTitle(id, title, channel));

// ---------- 녹음 ----------
async function toggleRec() {
  if (isRecording()) return finishRecording();
  const c = songs.state.current;
  if (!c) { setTab('find'); $('#q').focus(); toast('노래를 먼저 골라 주세요.'); return; }
  if (!(await ensureMic())) return;
  try {
    await startRecording({ song: c.title, songType: c.type, preset: audio.presetName() });
    mrFromStartIfIdle();
    if (c.type === 'yt') toast('유튜브 반주는 녹음에 들어가지 않고 내 목소리만 녹음돼요.', 4000);
  } catch (e) { toast(e.message, 5000); }
}
async function finishRecording() {
  const rec = await stopRecording();
  mrPause();
  if (!rec) return;
  logPractice(rec);
  setResult(rec);
  location.hash = '#/result';
}
$('#recBtn').addEventListener('click', toggleRec);
$('#stopRec').addEventListener('click', finishRecording);
on('rec:state', renderNow);
on('rec:tick', t => { $('#recTime').textContent = fmtTime2(t); });

// ---------- 지금 / 다음 곡 ----------
function renderNow() {
  const c = songs.state.current, rec = isRecording();
  $('#curTitle').textContent = c ? c.title : '아직 고른 노래가 없어요';
  const rb = $('#recBtn');
  rb.classList.toggle('on', rec); rb.classList.toggle('pulse', rec);
  rb.setAttribute('aria-label', rec ? '녹음 멈추기' : '녹음 시작');
  $('#recTime').classList.toggle('on', rec);
  if (!rec) $('#recTime').textContent = '00:00';
  $('#recHint').textContent = rec ? (c?.type === 'yt' ? '녹음 중 (목소리만)' : '녹음 중이에요') : c ? '녹음 버튼을 누르면 시작돼요' : '노래를 먼저 골라 주세요';
  $('#stopRec').hidden = !rec;
  if (!c) stage.dataset.mode = 'empty';
}
function renderNext() {
  const nx = songs.state.queue[0], el = $('#nextTitle'), b = $('#skipBtn');
  el.textContent = nx ? nx.title : '예약한 노래가 없어요';
  el.classList.toggle('none', !nx);
  b.disabled = !nx;
  b.classList.toggle('gbtn', !!nx); b.classList.toggle('btn-soft', !nx);
  $('#qCount').textContent = songs.state.queue.length;
}
$('#skipBtn').addEventListener('click', () => {
  if (isRecording()) return toast('녹음 중에는 곡을 바꿀 수 없어요. 녹음을 먼저 멈춰 주세요.');
  songs.next();
});

// ---------- 마이크 칩 ----------
function renderMicChip() {
  const onM = audio.micOn(), chip = $('#micChip');
  chip.classList.toggle('off', !onM);
  const nm = onM ? (audio.mic.label || '마이크').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '') : '마이크 켜기';
  $('#micName').textContent = onM ? (/default|기본/i.test(nm) ? '기본 마이크' : nm) : nm;
  chip.title = onM ? '마이크 설정' : '눌러서 마이크 켜기';
}
$('#micChip').addEventListener('click', async e => {
  if (audio.micOn()) return; // 설정 화면으로 이동
  e.preventDefault();
  if (!(await ensureMic())) location.hash = '#/mic';
});
on('mic', renderMicChip);

// ---------- 탭 ----------
function setTab(t) {
  tab = t;
  $$('.tabs [role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  ['find', 'queue', 'fx'].forEach(k => { $('#pane-' + k).hidden = k !== t; });
}
$('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
$('.tabs').addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const ks = ['find', 'queue', 'fx'], i = ks.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1);
  setTab(ks[(i + 3) % 3]); $('#tab-' + tab).focus();
});
on('room:tab', setTab);

// ---------- 노래 찾기 ----------
function songRow(s) {
  songMap.set(s.key, s);
  const queued = songs.isQueued(s.key), isCur = songs.state.current?.key === s.key;
  const cover = s.type === 'yt' ? `style="background-image:url('${yt.thumb(s.vid)}')"` : '';
  return `<div class="song lift">
    <span class="cv" ${cover} aria-hidden="true"></span>
    <div class="tx"><b title="${esc(s.title)}">${esc(s.title)}</b><span>${esc(s.sub)}</span></div>
    <button type="button" class="btn btn-line btn-sm" data-act="add" data-key="${esc(s.key)}" ${queued || isCur ? 'disabled' : ''} aria-label="${esc(s.title)} 예약하기">${isCur ? '부르는 중' : queued ? '예약됨' : '+ 예약'}</button>
    <button type="button" class="btn gbtn btn-sm" data-act="sing" data-key="${esc(s.key)}" aria-label="${esc(s.title)} 부르기">부르기</button>
  </div>`;
}
let findMsg = '';
function renderFind() {
  songMap = new Map();
  const { files, found } = songs.state, recent = songs.getRecent();
  let h = '';
  if (files.length) h += `<p class="list-h">내 MP3</p><div class="list">${files.map(songRow).join('')}</div>`;
  if (found.length) h += `<p class="list-h">찾은 노래</p><div class="list">${found.map(songRow).join('')}</div>`;
  if (recent.length) h += `<p class="list-h">최근 부른 노래</p><div class="list">${recent.map(songRow).join('')}</div>`;
  if (!h && !findMsg) h = `<div class="hint-box">노래 제목을 찾거나, 유튜브에서 MR 영상 주소를 복사해 위 칸에 붙여넣어 주세요. 갖고 있는 MP3도 바로 올릴 수 있어요.</div>`;
  $('#results').innerHTML = h;
  $('#findMsg').innerHTML = findMsg;
}
$('#results').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const s = songMap.get(b.dataset.key); if (!s) return;
  if (b.dataset.act === 'add') { if (songs.enqueue(s)) toast(`예약했어요: ${s.title}`); }
  else {
    if (isRecording()) return toast('녹음 중에는 곡을 바꿀 수 없어요. 대신 "+ 예약"을 눌러 두세요.');
    songs.sing(s);
  }
});

async function resolveUrl(text) {
  const id = yt.ytId(text);
  if (!id) { findMsg = `<div class="hint-box">유튜브 주소를 알아보지 못했어요. 영상 페이지 주소를 그대로 붙여넣어 주세요.</div>`; renderFind(); return; }
  const s = songs.ytSong(id, '유튜브 영상 불러오는 중…', '유튜브');
  findMsg = ''; songs.setFound([s]);
  const info = await yt.fetchTitle(id);
  songs.updateTitle(id, info?.title || '유튜브 반주', info?.channel ? `${info.channel} · 유튜브` : '유튜브');
}
$('#searchForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (!q) { $('#q').focus(); return; }
  if (yt.looksLikeUrl(q)) { $('#q').value = ''; return resolveUrl(q); }
  if (yt.hasSearchApi()) {
    findMsg = '<p class="hint">찾는 중…</p>'; renderFind();
    try {
      const list = await yt.search(q);
      findMsg = list.length ? '' : '<div class="hint-box">검색 결과가 없어요. 다른 말로 찾아보세요.</div>';
      songs.setFound(list.map(r => songs.ytSong(r.vid, r.title, r.channel + ' · 유튜브')));
    } catch (err) { findMsg = `<div class="hint-box">${esc(err.message)}</div>`; renderFind(); }
    return;
  }
  window.open(yt.searchUrl(q), '_blank', 'noopener');
  findMsg = `<div class="hint-box">유튜브에서 "<b>${esc(q)}</b> MR" 검색 결과를 새 탭으로 열었어요. 마음에 드는 반주 영상의 주소를 복사해서 위 칸에 붙여넣어 주세요.</div>`;
  renderFind();
});
$('#q').addEventListener('paste', e => {
  const t = e.clipboardData?.getData('text') || '';
  if (yt.ytId(t) && yt.looksLikeUrl(t)) { e.preventDefault(); $('#q').value = ''; resolveUrl(t); }
});
$('#pasteBtn').addEventListener('click', async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (yt.ytId(t)) return resolveUrl(t);
  } catch {}
  $('#q').focus();
  findMsg = '<div class="hint-box">유튜브 영상 주소를 복사한 뒤, 위 칸에 붙여넣어 주세요 (Ctrl+V).</div>';
  renderFind();
});
$('#mp3In').addEventListener('change', e => {
  const fs = [...e.target.files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));
  e.target.value = '';
  if (!fs.length) return toast('오디오 파일만 올릴 수 있어요.');
  songs.addFiles(fs);
  toast(fs.length > 1 ? `MP3 ${fs.length}곡을 올렸어요.` : `올렸어요: ${fs[0].name}`);
});
// 무대로 파일 끌어다 놓기
stage.addEventListener('dragover', e => { e.preventDefault(); });
stage.addEventListener('drop', e => {
  e.preventDefault();
  const fs = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('audio/'));
  if (!fs.length) return;
  const [first] = songs.addFiles(fs);
  if (!isRecording()) songs.sing(first);
});

// ---------- 예약 ----------
function renderQueue() {
  const q = songs.state.queue;
  $('#queueList').innerHTML = q.length ? q.map((s, i) => `<div class="q-item up">
      <span class="no">${i + 1}</span>
      <span class="tt" title="${esc(s.title)}">${esc(s.title)}</span>
      ${i > 0 ? `<button type="button" class="icon-btn" data-up="${i}" aria-label="한 칸 위로"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>` : ''}
      <button type="button" class="icon-btn" data-del="${i}" aria-label="예약 취소">${ICON.x}</button>
    </div>`).join('')
    : `<div class="empty"><b>예약한 노래가 없어요</b><p>"노래 찾기"에서 + 예약을 눌러 보세요.</p></div>`;
}
$('#queueList').addEventListener('click', e => {
  const d = e.target.closest('[data-del]'), u = e.target.closest('[data-up]');
  if (d) songs.dequeue(+d.dataset.del);
  if (u) songs.moveUp(+u.dataset.up);
});

// ---------- 분위기 ----------
function renderPresets() {
  $('#presets').innerHTML = audio.PRESETS.map(([n], i) => `<button type="button" data-p="${i}" aria-pressed="${i === settings.preset}">${n}</button>`).join('');
  $('#pdesc').textContent = audio.PRESETS[settings.preset][1];
}
$('#presets').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) audio.applyPreset(+b.dataset.p); });
on('fx:preset', renderPresets);
$('#resetFx').addEventListener('click', () => { audio.resetPreset(); toast(`"${audio.presetName()}" 값으로 되돌렸어요.`); });

const groupSum = ks => ks.slice(0, 2).map(k => audio.SL[k][4](audio.V[k])).join(' · ');
function renderGroups() {
  $('#groups').innerHTML = audio.GROUPS.map(([t, d, ks, exp], i) => `<div class="grp${i === openGroup ? ' open' : ''}" data-g="${i}">
    <button type="button" aria-expanded="${i === openGroup}" aria-controls="grp-${i}"><b>${t}${exp ? '<span class="exp">실험적</span>' : ''}</b><span class="sum" data-sum="${i}">${groupSum(ks)}</span></button>
    <div class="body" id="grp-${i}"><div><div class="inner">
      <p>${d}</p>
      ${ks.map(k => `<label class="sl"><span>${audio.SL[k][0]}<output data-o="${k}"></output></span><input type="range" data-k="${k}"></label>`).join('')}
      ${i === 0 ? `<label class="toggle"><input type="checkbox" id="monChk">이어폰으로 내 목소리 듣기</label>
      <label class="toggle"><input type="checkbox" id="vmChk">음성 모드 (휴대폰 마이크 크게)</label>
      <p class="small" style="margin:4px 0 0 28px">휴대폰에서 목소리가 작으면 켜 두세요. 휴대폰의 통화용 마이크 처리를 써서 소리를 키워요. PC에서는 꺼 두는 게 소리가 더 자연스러워요.</p>` : ''}
      ${ks.includes('pitch') ? `<p class="small" id="pitchNote" hidden style="margin:10px 0 0">이 브라우저에서는 키 조절이 꺼져 있어요.</p>` : ''}
    </div></div></div>
  </div>`).join('');
  $('#monChk').checked = settings.monitor;
  $('#vmChk').checked = audio.voiceMode();
}
$('#groups').addEventListener('click', e => {
  const b = e.target.closest('.grp > button'); if (!b) return;
  const g = +b.parentElement.dataset.g;
  openGroup = openGroup === g ? -1 : g;
  $$('#groups .grp').forEach((el, i) => { el.classList.toggle('open', i === openGroup); el.firstElementChild.setAttribute('aria-expanded', String(i === openGroup)); });
});
$('#groups').addEventListener('change', e => {
  if (e.target.id === 'vmChk') {
    audio.setVoiceMode(e.target.checked).then(() => toast(e.target.checked ? '음성 모드를 켰어요.' : '음성 모드를 껐어요.')).catch(err => toast(audio.micErrorText(err), 5000));
    return;
  }
  if (e.target.id !== 'monChk') return;
  settings.monitor = e.target.checked; saveSettings(); audio.setMonitor(settings.monitor);
});
on('fx:value', ({ k }) => {
  audio.GROUPS.forEach(([, , ks], i) => { if (ks.includes(k)) { const el = $(`[data-sum="${i}"]`); if (el) el.textContent = groupSum(ks); } });
  if (k === 'mrVol') yt.setVolume(audio.V.mrVol);
});
on('audio:ready', a => { if (!a.worklet) { const n = $('#pitchNote'); if (n) n.hidden = false; } });

// ---------- 화면 ----------
on('songs', () => { renderFind(); renderQueue(); renderNext(); renderNow(); });
on('songs:play', playSong);

const VIZ = 40;
export function init() {
  yt.mount($('#ytHost'));
  $('#stageViz').innerHTML = '<span></span>'.repeat(VIZ);
  renderPresets(); renderGroups(); renderFind(); renderQueue(); renderNext(); renderNow(); renderMicChip();
}
export function enter() { renderMicChip(); }
export function frame() {
  const lv = audio.inputLevel();
  $$('#micChip .lv span').forEach((s, i) => { s.style.height = Math.max(15, Math.min(100, lv * (100 + i * 30) - i * 10)) + '%'; });
  if (stage.dataset.mode === 'file') {
    const sp = audio.spectrum(VIZ), bars = $('#stageViz').children;
    for (let i = 0; i < VIZ; i++) bars[i].style.height = Math.max(8, sp[i] * 100) + '%';
  }
}
export function pauseMusic() { mrPause(); }
