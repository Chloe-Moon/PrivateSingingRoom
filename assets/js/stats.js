// 연습 기록(연속 연습, 이번 주 목표, 배지). 녹음을 마칠 때마다 하루 기록을 남겨요.
import { dayKey } from './util.js';
import { CONFIG } from './config.js';

const KEY = 'kkk-practice-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export function logPractice({ preset, duration }) {
  if ((duration || 0) < CONFIG.minPracticeSec) return;
  const log = load();
  log.push({ day: dayKey(), preset, at: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(log.slice(-2000))); } catch {}
}

const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export function getStats(savedCount = 0) {
  const log = load();
  const days = new Set(log.map(e => e.day));
  // 연속 연습: 오늘(없으면 어제)부터 거꾸로
  let streak = 0, d = new Date();
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  while (days.has(dayKey(d))) { streak++; d = addDays(d, -1); }
  const mon = monday();
  const week = ['월', '화', '수', '목', '금', '토', '일'].map((n, i) => {
    const k = dayKey(addDays(mon, i));
    return { n, on: days.has(k), today: k === dayKey() };
  });
  const weekCount = log.filter(e => e.at >= mon.getTime()).length;
  const ballad = log.filter(e => e.preset === '발라드').length;
  const badges = [
    { n: '첫 녹음', got: log.length >= 1 || savedCount >= 1, todo: '첫 녹음 · 한 곡 불러 보세요' },
    { n: '발라드 3곡', got: ballad >= 3, todo: `발라드 3곡 · ${3 - ballad}곡 남음` },
    { n: '10곡 달성', got: log.length >= 10, todo: `10곡 달성 · ${10 - log.length}곡 남음` },
    { n: '일주일 개근', got: streak >= 7, todo: `일주일 개근 · ${7 - streak}일 남음` },
  ];
  return { streak, week, weekCount, goal: CONFIG.weeklyGoal, badges, practicedToday: days.has(dayKey()) };
}
