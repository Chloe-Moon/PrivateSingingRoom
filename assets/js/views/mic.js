// 마이크 설정: 허용 → 이어폰 확인 → 소리 확인 (장치 고르기)
import { $, $$, esc, on } from '../util.js';
import { settings, saveSettings } from '../settings.js';
import * as audio from '../audio.js';

const NB = 14;
const hist = new Array(NB).fill(0);
let fr = 0;

function renderState() {
  const onM = audio.micOn();
  $('#step1').classList.toggle('done', onM);
  $('#step1 .tag-ok').hidden = !onM;
  const b = $('#allowBtn');
  b.textContent = onM ? '마이크가 연결됐어요' : '마이크 허용하기';
  b.classList.toggle('ok', onM);
  b.style.background = onM ? '' : 'var(--blue)';
  b.style.color = onM ? '' : '#fff';
  const ear = settings.earphone;
  $('#earChk').checked = ear;
  $('#step2').classList.toggle('done', ear);
  $('#step2 .tag-ok').hidden = !ear;
  $('#goRoom').classList.toggle('ready', onM && ear);
  const lat = audio.latencyMs();
  $('#latInfo').textContent = onM ? `연결됨: ${audio.mic.label}${lat ? ` · 지연 약 ${lat}ms` : ''}` : '';
  audio.setMonitor(settings.monitor && ear);
}

async function fillDevices() {
  const { inputs, outputs } = await audio.listDevices();
  const opt = (list, def, cur) => `<option value="">${def}</option>` + list.filter(d => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === cur ? ' selected' : ''}>${esc(d.label || '장치 ' + (i + 1))}</option>`).join('');
  $('#micSel').innerHTML = opt(inputs, '기본 마이크', settings.mic);
  $('#outSel').innerHTML = opt(outputs, '기본 출력', settings.out);
  $('#outWrap').hidden = !audio.canPickOutput();
}

$('#allowBtn').addEventListener('click', async () => {
  $('#micErr').hidden = true;
  try { await audio.startMic(); await fillDevices(); }
  catch (e) { $('#micErr').textContent = audio.micErrorText(e); $('#micErr').hidden = false; }
  renderState();
});
$('#earChk').addEventListener('change', e => { settings.earphone = e.target.checked; saveSettings(); renderState(); });
$('#micSel').addEventListener('change', async e => {
  settings.mic = e.target.value; saveSettings();
  if (audio.micOn()) { try { await audio.startMic(); } catch (err) { $('#micErr').textContent = audio.micErrorText(err); $('#micErr').hidden = false; } }
  renderState();
});
$('#outSel').addEventListener('change', async e => {
  try { await audio.setOutput(e.target.value); } catch { $('#micErr').textContent = '출력 장치를 바꾸지 못했어요.'; $('#micErr').hidden = false; }
});
$('#goRoom').addEventListener('click', () => { settings.setupDone = true; saveSettings(); });
navigator.mediaDevices?.addEventListener?.('devicechange', fillDevices);
on('mic', renderState);

export function init() {
  $('#micMeter').innerHTML = '<span></span>'.repeat(NB);
  fillDevices();
}
export function enter() { renderState(); fillDevices(); }
export function leave() { audio.setMonitor(settings.monitor); }
export function frame() {
  if (++fr % 3) return;
  hist.shift(); hist.push(audio.inputLevel());
  const bars = $('#micMeter').children;
  for (let i = 0; i < NB; i++) bars[i].style.height = Math.max(12, hist[i] * 100) + '%';
}
