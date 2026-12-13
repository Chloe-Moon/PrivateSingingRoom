// 사용자 설정 (브라우저 localStorage). 로그인 도입 후엔 계정 설정과 동기화할 자리.
const KEY = 'kkk-settings-v1';
const DEFAULTS = {
  values: {},        // 효과 슬라이더 값 (audio.js의 DEF 위에 덮어씀)
  preset: 1,         // 선택한 분위기 (기본: 노래방)
  mic: '',           // 마이크 deviceId
  out: '',           // 출력 deviceId
  monitor: true,     // 이어폰으로 내 목소리 듣기
  earphone: false,
  setupDone: false,  // 마이크 설정 화면을 한 번 거쳤는지
};
let S;
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = { ...DEFAULTS }; }
let t = 0;
export const settings = S;
export function saveSettings() {
  clearTimeout(t);
  t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 150);
}
