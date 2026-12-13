// 녹음 결과: 다시 듣기, 이름 짓기, 녹음함에 저장, 내려받기
import { $, esc, fmtTime, fmtKoDur, koDate, toast, ICON, emit } from '../util.js';
import { recordings } from '../db.js';
import { getStats } from '../stats.js';

let rec = null, url = null, saved = false, peaks = [];
const el = new Audio();
const N = 64;

export function setResult(r) {
  if (url) URL.revokeObjectURL(url);
  rec = r; saved = false; peaks = [];
  url = URL.createObjectURL(r.blob);
  el.src = url;
  rec.title = `${r.song || '녹음'} - ${koDate(new Date(r.createdAt))}`;
  computePeaks(r.blob);
}

async function computePeaks(blob) {
  try {
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const d = buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / N));
    const raw = Array.from({ length: N }, (_, i) => { let m = 0; for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += 8) m = Math.max(m, Math.abs(d[j])); return m; });
    const mx = Math.max(...raw, 0.01);
    peaks = raw.map(v => 0.12 + 0.88 * (v / mx));
  } catch { peaks = Array.from({ length: N }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 0.7))); }
  drawWave();
}
function drawWave() {
  $('#resWave').innerHTML = (peaks.length ? peaks : new Array(N).fill(0.12)).map(p => `<span style="height:${Math.round(p * 100)}%"></span>`).join('');
  progress();
}
const dur = () => (isFinite(el.duration) && el.duration > 0 ? el.duration : rec?.duration || 0);
function progress() {
  const p = dur() ? el.currentTime / dur() : 0, k = Math.round(p * N);
  [...$('#resWave').children].forEach((s, i) => s.classList.toggle('on', i < k));
  $('#resWave').setAttribute('aria-valuenow', String(Math.round(p * 100)));
  $('#resCur').textContent = fmtTime(el.currentTime);
}
function setIcon() {
  $('#resPlay').innerHTML = (el.paused ? ICON.play : ICON.pause).replace('<svg', '<svg fill="#fff" width="26" height="26"');
  $('#resPlay').setAttribute('aria-label', el.paused ? '재생' : '멈추기');
}
el.addEventListener('timeupdate', progress);
el.addEventListener('play', setIcon); el.addEventListener('pause', setIcon); el.addEventListener('ended', setIcon);
$('#resPlay').addEventListener('click', () => (el.paused ? el.play() : el.pause()));
const seekTo = p => { if (dur()) { el.currentTime = Math.max(0, Math.min(1, p)) * dur(); progress(); } };
$('#resWave').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); seekTo((e.clientX - r.left) / r.width); });
$('#resWave').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') seekTo((el.currentTime + 5) / dur());
  if (e.key === 'ArrowLeft') seekTo((el.currentTime - 5) / dur());
});

export const extFor = mime => (/mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm');
export function download(blob, name, mime) {
  const a = document.createElement('a');
  const u = URL.createObjectURL(blob);
  a.href = u; a.download = `${(name || '카라오켕 녹음').replace(/[\\/:*?"<>|]/g, '_')}.${extFor(mime)}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

$('#resSave').addEventListener('click', async () => {
  if (!rec || saved) return;
  const title = $('#resName').value.trim() || rec.title;
  try {
    await recordings.add({ title, blob: rec.blob, mime: rec.mime, duration: rec.duration, preset: rec.preset, song: rec.song, songType: rec.songType, createdAt: rec.createdAt });
    saved = true;
    $('#resSave').textContent = '저장했어요';
    $('#resSave').disabled = true;
    toast('녹음함에 저장했어요.');
    el.pause();
    location.hash = '#/library';
  } catch (e) { toast('저장하지 못했어요. 브라우저 저장 공간이 부족할 수 있어요.', 5000); }
});
$('#resDl').addEventListener('click', () => rec && download(rec.blob, $('#resName').value.trim() || rec.title, rec.mime));
$('#resAgain').addEventListener('click', () => { el.pause(); location.hash = '#/room'; });
$('#resOther').addEventListener('click', () => { el.pause(); emit('room:tab', 'find'); });

export function init() { setIcon(); }
export function enter() {
  $('#resEmpty').hidden = !!rec;
  $('#resBody').hidden = !rec;
  if (!rec) return;
  const st = getStats();
  $('#resStreak').textContent = st.streak > 0 ? `오늘 연습 완료 · 연속 ${st.streak}일째` : '연습 완료';
  $('#resMeta').innerHTML = `${esc(rec.song)} · ${fmtKoDur(rec.duration)} · 분위기: ${esc(rec.preset)}`;
  $('#resDur').textContent = fmtTime(rec.duration);
  $('#resName').value = rec.title;
  $('#resSave').textContent = saved ? '저장했어요' : '녹음함에 저장';
  $('#resSave').disabled = saved;
  const note = $('#resNote');
  note.hidden = rec.songType !== 'yt';
  note.textContent = '유튜브 반주로 부른 곡이라 녹음에는 내 목소리만 들어 있어요. 반주까지 담으려면 MP3로 불러 주세요.';
  drawWave(); setIcon();
}
export function leave() { el.pause(); }
