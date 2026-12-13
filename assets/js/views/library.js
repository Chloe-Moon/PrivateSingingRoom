// 내 녹음함: 브라우저에 저장된 녹음 목록 + 연습 기록
import { $, esc, fmtKoDur, relDay, toast, ICON } from '../util.js';
import { recordings } from '../db.js';
import { getStats } from '../stats.js';
import { download } from './result.js';

const el = new Audio();
let items = [], playing = null, url = null;
const sureT = new Map();

function renderStats() {
  const s = getStats(items.length);
  $('#streakN').textContent = `${s.streak}일째`;
  $('#weekRow').innerHTML = s.week.map(w => `<div><i class="${w.on ? 'on' : ''}${w.today ? ' today' : ''}"></i><span>${w.n}</span></div>`).join('');
  $('#goalN').textContent = Math.min(s.weekCount, 99);
  $('#goalT').textContent = s.goal;
  requestAnimationFrame(() => { $('#goalBar').style.width = Math.min(100, s.weekCount / s.goal * 100) + '%'; });
  $('#badges').innerHTML = s.badges.map(b => b.got ? `<span class="badge chip">${b.n}</span>` : `<span class="badge todo">${esc(b.todo)}</span>`).join('');
}

function render() {
  $('#libCount').textContent = items.length;
  $('#libEmpty').hidden = items.length > 0;
  $('#recList').innerHTML = items.map((r, i) => `<div class="glass lift up rec-item${playing === r.id ? ' playing' : ''}" data-id="${r.id}" style="animation-delay:${(0.1 + i * 0.05).toFixed(2)}s">
    <button type="button" class="pb" data-act="play" aria-label="${playing === r.id ? '멈추기' : '재생'}">${playing === r.id ? ICON.pause : ICON.play}</button>
    <div class="tx"><b>${esc(r.title)}</b><span>${fmtKoDur(r.duration)} · ${esc(r.preset || '')} · ${relDay(r.createdAt)}${r.songType === 'yt' ? ' · 목소리만' : ''}</span>
      <div class="prog" aria-hidden="true"><div></div></div></div>
    <div class="ac">
      <button type="button" class="btn btn-ghost" data-act="dl">내려받기</button>
      <button type="button" class="btn btn-del" data-act="del">지우기</button>
    </div>
  </div>`).join('');
}

function stop() { el.pause(); playing = null; if (url) { URL.revokeObjectURL(url); url = null; } }
el.addEventListener('ended', () => { stop(); render(); });
el.addEventListener('timeupdate', () => {
  const bar = document.querySelector(`.rec-item[data-id="${playing}"] .prog div`);
  const r = items.find(x => x.id === playing);
  const d = isFinite(el.duration) && el.duration ? el.duration : r?.duration || 1;
  if (bar) bar.style.width = Math.min(100, el.currentTime / d * 100) + '%';
});

$('#recList').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = +b.closest('[data-id]').dataset.id, r = items.find(x => x.id === id);
  if (!r) return;
  if (b.dataset.act === 'play') {
    if (playing === id) { stop(); }
    else { stop(); url = URL.createObjectURL(r.blob); el.src = url; el.play().catch(() => toast('재생하지 못했어요.')); playing = id; }
    render();
  } else if (b.dataset.act === 'dl') {
    download(r.blob, r.title, r.mime);
  } else if (b.dataset.act === 'del') {
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = '정말 지울까요?';
      clearTimeout(sureT.get(id));
      sureT.set(id, setTimeout(() => { b.classList.remove('sure'); b.textContent = '지우기'; }, 3500));
      return;
    }
    if (playing === id) stop();
    await recordings.remove(id);
    items = items.filter(x => x.id !== id);
    render(); renderStats();
    toast('녹음을 지웠어요.');
  }
});

export function init() {}
export async function enter() {
  try { items = await recordings.list(); } catch { items = []; toast('녹음함을 열지 못했어요. 시크릿 모드에서는 저장이 안 될 수 있어요.', 5000); }
  renderStats();
  render();
}
export function leave() { stop(); }
