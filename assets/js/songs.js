// 지금 부르는 곡, 예약 목록, 최근 부른 곡.
// 곡: { key, type: 'yt'|'file', vid?, file?, title, sub }
import { emit } from './util.js';

const RKEY = 'kkk-recent-v1';
let recent = [];
try { recent = JSON.parse(localStorage.getItem(RKEY) || '[]'); } catch {}

export const state = { current: null, queue: [], found: [], files: [] };

let n = 0;
export const ytSong = (vid, title, sub) => ({ key: 'yt:' + vid, type: 'yt', vid, title: title || '유튜브 반주', sub: sub || '유튜브' });
export const fileSong = file => ({ key: 'file:' + (++n) + ':' + file.name, type: 'file', file, title: file.name.replace(/\.[^.]+$/, ''), sub: '내 MP3' });

const changed = () => emit('songs', state);

export function sing(song) {
  state.current = song;
  state.queue = state.queue.filter(q => q.key !== song.key);
  if (song.type === 'yt') addRecent(song);
  changed();
  emit('songs:play', song);
}
export function enqueue(song) {
  if (state.queue.some(q => q.key === song.key) || state.current?.key === song.key) return false;
  state.queue.push(song); changed(); return true;
}
export const isQueued = key => state.queue.some(q => q.key === key);
export function dequeue(i) { state.queue.splice(i, 1); changed(); }
export function moveUp(i) { if (i > 0) { [state.queue[i - 1], state.queue[i]] = [state.queue[i], state.queue[i - 1]]; changed(); } }
export function next() { const s = state.queue[0]; if (s) sing(s); return s; }
export function setFound(list) { state.found = list; changed(); }
export function addFiles(files) { state.files = [...files.map(fileSong), ...state.files]; changed(); return state.files; }

export function updateTitle(vid, title, sub) {
  const fix = s => { if (s?.type === 'yt' && s.vid === vid) { s.title = title; if (sub) s.sub = sub; } };
  [state.current, ...state.queue, ...state.found, ...recent].forEach(fix);
  saveRecent(); changed();
}

export const getRecent = () => recent;
function addRecent(s) {
  recent = [{ key: s.key, type: 'yt', vid: s.vid, title: s.title, sub: s.sub }, ...recent.filter(r => r.key !== s.key)].slice(0, 12);
  saveRecent();
}
function saveRecent() { try { localStorage.setItem(RKEY, JSON.stringify(recent)); } catch {} }
export function removeRecent(key) { recent = recent.filter(r => r.key !== key); saveRecent(); changed(); }
