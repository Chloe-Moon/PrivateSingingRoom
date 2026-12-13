// 오디오 엔진: 테스트 페이지(/test/)의 Web Audio 그래프를 그대로 옮긴 것.
// 마이크 → 입력 볼륨 → 목소리 키 → 저음 컷 → EQ(3밴드) → 컴프레서 → [원음 + 에코 + 리버브] → 전체 볼륨 → 이어폰/녹음
// MP3 반주 → 반주 키 → 반주 볼륨 → 이어폰/녹음
// 유튜브 반주는 브라우저 보안상 이 그래프에 들어올 수 없어요(효과·녹음 불가).
import { settings, saveSettings } from './settings.js';
import { emit, isMobile } from './util.js';

const pct = v => v + '%', db = v => (v > 0 ? '+' : '') + v + ' dB', st = v => (v > 0 ? '+' : '') + v + ' 반음';

export const DEF = { inGain: 100, pitch: 0, lowcut: 80, low: 0, mid: 0, high: 0, thr: -24, ratio: 4, echoMix: 25, echoTime: 200, echoFb: 30, revMix: 25, revSize: 2, master: 90, mrVol: 80, mrKey: 0, gate: -55 };

// [이름, 최소, 최대, 간격, 표시]
export const SL = {
  inGain: ['마이크 볼륨', 0, 1000, 10, pct], master: ['전체 볼륨', 0, 300, 1, pct],
  echoMix: ['에코 양', 0, 100, 1, pct], echoTime: ['에코 간격', 40, 800, 10, v => v + ' ms'], echoFb: ['에코 반복 횟수', 0, 90, 1, pct],
  revMix: ['울림 양', 0, 100, 1, pct], revSize: ['공간 크기', 0.3, 6, 0.1, v => (+v).toFixed(1) + ' 초'],
  low: ['저음 (따뜻함)', -12, 12, 1, db], mid: ['중고음 (또렷함)', -12, 12, 1, db], high: ['고음 (공기감, 반짝임)', -12, 12, 1, db],
  lowcut: ['저음 잡음 컷', 20, 300, 5, v => v + ' Hz'],
  gate: ['문턱 (높일수록 더 많이 잘라요)', -80, -20, 1, v => (v <= -80 ? '꺼짐' : v + ' dB')],
  thr: ['적용 강도', -60, 0, 1, v => v + ' dB'], ratio: ['누르는 정도', 1, 20, 0.5, v => v + ' : 1'],
  pitch: ['목소리 키', -6, 6, 1, st],
  mrVol: ['반주 볼륨', 0, 150, 1, pct], mrKey: ['반주 키 (MP3만)', -6, 6, 1, st],
};

// [제목, 설명, 슬라이더, 실험적]
export const GROUPS = [
  ['마이크', '마이크 소리가 너무 작거나 크면 여기서 맞춰요. 너무 크게 올려도 소리가 깨지지 않게 자동으로 꼭대기를 눌러 줘요.', ['inGain', 'master']],
  ['에코', '노래방 하면 떠오르는 울려 퍼지는 소리. 간격이 짧으면 꽉 찬 느낌, 길면 산에서 외치는 느낌이에요.', ['echoMix', 'echoTime', 'echoFb']],
  ['리버브 (공간 울림)', '큰 홀에서 부르는 것처럼 소리를 부드럽게 감싸 줘요.', ['revMix', 'revSize']],
  ['EQ (음색)', '목소리가 답답하면 고음을, 얇으면 저음을 올려 보세요.', ['low', 'mid', 'high']],
  ['숨소리·잡음 줄이기', '노래를 쉬는 동안 들어오는 숨소리, 방 잡음을 자동으로 줄여요. 노래 첫소리가 잘리면 문턱을 낮춰 주세요. 맨 왼쪽은 꺼짐이에요.', ['gate']],
  ['저음 잡음 컷', '책상 진동, 숨소리, 에어컨 웅웅거림 같은 낮은 잡음을 잘라내요. 보통 80~120Hz면 충분해요.', ['lowcut']],
  ['컴프레서 (소리 고르게)', '작게 부른 부분과 크게 지른 부분의 차이를 줄여요. 강도를 낮출수록 더 많이 눌러요.', ['thr', 'ratio']],
  ['목소리 키', '내 목소리 음높이를 반음 단위로 바꿔요. 재미용 기능이에요.', ['pitch'], true],
  ['반주', '반주 크기를 맞춰요. 반주 키는 내 MP3로 부를 때만 바뀌어요.', ['mrVol', 'mrKey']],
];

export const PRESETS = [
  ['원음', '효과 없이 깨끗한 내 목소리. 다른 분위기와 비교할 때 써 보세요.', { echoMix: 0, revMix: 0, thr: -10, ratio: 2 }],
  ['노래방', '우리가 아는 그 노래방 소리. 에코가 확실하게 들어가요.', { echoMix: 40, echoTime: 170, echoFb: 38, revMix: 18, revSize: 1.4, mid: 2, high: 2 }],
  ['발라드', '부드럽고 넓은 울림. 감성 발라드나 느린 노래에 잘 어울려요.', { echoMix: 15, echoTime: 380, echoFb: 25, revMix: 45, revSize: 3.5, low: 1, high: 3, thr: -28 }],
  ['콘서트홀', '큰 공연장에서 부르는 느낌. 울림이 길게 남아요.', { echoMix: 10, echoTime: 300, echoFb: 20, revMix: 60, revSize: 5 }],
  ['또렷하게', '울림을 줄이고 발음이 잘 들리게. 빠른 노래나 랩에 좋아요.', { echoMix: 0, revMix: 12, revSize: 0.8, mid: 5, high: 2, lowcut: 120, thr: -32, ratio: 6 }],
  ['목욕탕', '짧고 촘촘한 메아리가 많은 재미용 소리.', { echoMix: 30, echoTime: 90, echoFb: 55, revMix: 70, revSize: 2.5 }],
  ['라디오', '옛날 라디오처럼 가운데 소리만 남겨요.', { echoMix: 0, revMix: 5, lowcut: 300, low: -12, mid: 8, high: -12, thr: -35, ratio: 10 }],
];
// 분위기를 바꿔도 유지하는 개인 값
const PERSONAL = ['inGain', 'pitch', 'master', 'mrVol', 'mrKey', 'gate'];

const presetValues = i => ({ ...DEF, ...PRESETS[i][2] });
export const V = { ...presetValues(settings.preset), ...settings.values };

// 휴대폰 첫 실행(또는 이 업데이트 후 첫 실행): 휴대폰 마이크는 작고 반주는 커서 기본값을 맞춰 둬요.
if (isMobile() && !settings.mobileTuned) {
  V.mrVol = Math.min(V.mrVol, 50);
  V.inGain = Math.max(V.inGain, 200);
  settings.mobileTuned = true;
  settings.values = { ...V };
  saveSettings();
}
// 휴대폰 2차 조정: 자동 음량 조절이 울림 꼬리와 숨소리까지 키워서, 울림 적은 분위기 + 마이크 150% + 게이트로 시작해요.
if (isMobile() && !settings.mobileTuned2) {
  const keep = { mrVol: V.mrVol, pitch: V.pitch, master: V.master, mrKey: V.mrKey };
  settings.preset = 4; // 또렷하게
  Object.assign(V, presetValues(4), keep, { inGain: 150, gate: -50 });
  settings.mobileTuned2 = true;
  settings.values = { ...V };
  saveSettings();
}
// 음성 모드: 휴대폰 OS의 통화용 마이크 처리(자동 음량 + 반향 제거)를 켜요. 휴대폰에선 기본으로 켜져요.
export const voiceMode = () => settings.voiceMode ?? isMobile();
export async function setVoiceMode(on) {
  settings.voiceMode = on; saveSettings();
  if (mic.stream) await startMic();
}

// ---------- graph ----------
const PITCH_SRC = `class PS extends AudioWorkletProcessor{
 static get parameterDescriptors(){return[{name:'ratio',defaultValue:1,minValue:0.5,maxValue:2}]}
 constructor(){super();this.N=8192;this.W=2048;this.b=[];this.w=0;this.ph=0}
 process(ins,outs,pr){const i=ins[0],o=outs[0];if(!i||!i.length)return true;
  const r=pr.ratio[0],N=this.N,W=this.W,n=i[0].length;
  while(this.b.length<i.length)this.b.push(new Float32Array(N));
  let w=this.w,ph=this.ph;const inc=(1-r)/W;
  for(let s=0;s<n;s++){
   for(let c=0;c<i.length;c++){const B=this.b[c];B[w]=i[c][s];
    if(r===1){if(o[c])o[c][s]=i[c][s];continue}
    let y=0;for(let k=0;k<2;k++){const p=(ph+k*0.5)%1,d=p*W+1,rp=(w-d+N)%N,i0=Math.floor(rp),f=rp-i0,g=Math.sin(Math.PI*p);
     y+=(B[i0]*(1-f)+B[(i0+1)%N]*f)*g*g}
    if(o[c])o[c][s]=y}
   ph+=inc;ph-=Math.floor(ph);w=(w+1)%N}
  this.w=w;this.ph=ph;return true}}
registerProcessor('ps',PS);
// 노이즈 게이트: 소리가 문턱보다 작으면 천천히 줄이고(-30dB), 커지면 빨리 열어요.
class Gate extends AudioWorkletProcessor{
 static get parameterDescriptors(){return[{name:'thr',defaultValue:-55,minValue:-100,maxValue:0}]}
 constructor(){super();this.env=0;this.g=1;this.hold=0;const sr=sampleRate;
  this.aEnv=Math.exp(-1/(0.005*sr));this.rEnv=Math.exp(-1/(0.08*sr));
  this.aG=Math.exp(-1/(0.004*sr));this.rG=Math.exp(-1/(0.18*sr));this.holdN=Math.floor(0.14*sr);this.floor=Math.pow(10,-30/20)}
 process(ins,outs,pr){const i=ins[0],o=outs[0];if(!i||!i.length)return true;
  const thrDb=pr.thr[0],off=thrDb<=-80,thr=Math.pow(10,thrDb/20),n=i[0].length;
  for(let s=0;s<n;s++){let x=0;for(let c=0;c<i.length;c++)x=Math.max(x,Math.abs(i[c][s]));
   this.env=x>this.env?this.aEnv*this.env+(1-this.aEnv)*x:this.rEnv*this.env+(1-this.rEnv)*x;
   let tgt=1;if(!off){if(this.env>=thr)this.hold=this.holdN;else if(this.hold>0)this.hold--;else tgt=this.floor}
   this.g=tgt>this.g?this.aG*this.g+(1-this.aG)*tgt:this.rG*this.g+(1-this.rG)*tgt;
   for(let c=0;c<i.length;c++)if(o[c])o[c][s]=i[c][s]*this.g}
  return true}}
registerProcessor('gate',Gate);`;

function makeIR(ctx, sec) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec)), ir = ctx.createBuffer(2, len, ctx.sampleRate), pre = Math.floor(ctx.sampleRate * 0.015);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = pre; i < len; i++) { const t = (i - pre) / (len - pre); d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < pre + 400 ? (i - pre) / 400 : 1); }
  }
  return ir;
}

export let A = null;
let initP = null;

export function ensureAudio() {
  return (initP ||= (async () => {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    let worklet = true;
    try { const u = URL.createObjectURL(new Blob([PITCH_SRC], { type: 'application/javascript' })); await ctx.audioWorklet.addModule(u); } catch { worklet = false; }
    const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const mkPitch = () => worklet ? new AudioWorkletNode(ctx, 'ps') : G(1);
    const a = {
      ctx, worklet, inG: G(1), pitch: mkPitch(), hp: ctx.createBiquadFilter(), lowS: ctx.createBiquadFilter(), peak: ctx.createBiquadFilter(), highS: ctx.createBiquadFilter(), comp: ctx.createDynamicsCompressor(), gate: worklet ? new AudioWorkletNode(ctx, 'gate') : G(1),
      dry: G(1), delay: ctx.createDelay(2), fb: G(.3), eLP: ctx.createBiquadFilter(), echoWet: G(.25), conv: ctx.createConvolver(), revWet: G(.25), master: G(.9), lim: ctx.createDynamicsCompressor(), mon: G(1),
      anIn: ctx.createAnalyser(), anOut: ctx.createAnalyser(), anMix: ctx.createAnalyser(), rec: ctx.createMediaStreamDestination(), mrPitch: mkPitch(), mrG: G(.8),
    };
    a.hp.type = 'highpass'; a.hp.Q.value = 0.7; a.lowS.type = 'lowshelf'; a.lowS.frequency.value = 200; a.peak.type = 'peaking'; a.peak.frequency.value = 2800; a.peak.Q.value = 0.9; a.highS.type = 'highshelf'; a.highS.frequency.value = 9000;
    a.eLP.type = 'lowpass'; a.eLP.frequency.value = 4500; a.comp.attack.value = 0.005; a.comp.release.value = 0.2; a.comp.knee.value = 8;
    a.anIn.fftSize = 2048; a.anOut.fftSize = 2048; a.anMix.fftSize = 256; a.anMix.smoothingTimeConstant = 0.75;
    a.inG.connect(a.anIn); a.inG.connect(a.pitch); a.pitch.connect(a.hp); a.hp.connect(a.lowS); a.lowS.connect(a.peak); a.peak.connect(a.highS); a.highS.connect(a.comp);
    // 게이트는 효과(에코·리버브) 앞에 둬서, 숨소리가 울림으로 번지지 않게 해요.
    a.comp.connect(a.gate);
    a.gate.connect(a.dry); a.dry.connect(a.master);
    a.gate.connect(a.delay); a.delay.connect(a.eLP); a.eLP.connect(a.fb); a.fb.connect(a.delay); a.eLP.connect(a.echoWet); a.echoWet.connect(a.master);
    a.gate.connect(a.conv); a.conv.connect(a.revWet); a.revWet.connect(a.master);
    // 마지막 리미터: 볼륨을 크게 올려도 소리가 깨지지 않게 꼭대기만 눌러요.
    a.lim.threshold.value = -3; a.lim.knee.value = 0; a.lim.ratio.value = 20; a.lim.attack.value = 0.002; a.lim.release.value = 0.12;
    a.master.connect(a.lim);
    a.lim.connect(a.anOut); a.lim.connect(a.anMix); a.lim.connect(a.mon); a.mon.connect(ctx.destination); a.lim.connect(a.rec);
    a.mrPitch.connect(a.mrG); a.mrG.connect(ctx.destination); a.mrG.connect(a.rec); a.mrG.connect(a.anMix);
    a.mon.gain.value = settings.monitor ? 1 : 0;
    A = a;
    Object.keys(V).forEach(k => apply(k, true));
    if (settings.out && ctx.setSinkId) ctx.setSinkId(settings.out).catch(() => {});
    emit('audio:ready', a);
    return a;
  })());
}

let irT = 0;
function apply(k, now) {
  if (!A) return;
  const v = +V[k], t = A.ctx.currentTime, set = (p, x) => now ? (p.value = x) : p.setTargetAtTime(x, t, 0.03);
  const pr = (node, x) => { if (A.worklet) set(node.parameters.get('ratio'), Math.pow(2, x / 12)); };
  ({
    inGain: () => set(A.inG.gain, v / 100), pitch: () => pr(A.pitch, v), lowcut: () => set(A.hp.frequency, v), gate: () => { if (A.worklet) set(A.gate.parameters.get('thr'), v); }, low: () => set(A.lowS.gain, v), mid: () => set(A.peak.gain, v), high: () => set(A.highS.gain, v),
    thr: () => set(A.comp.threshold, v), ratio: () => set(A.comp.ratio, v), echoMix: () => set(A.echoWet.gain, v / 100), echoTime: () => set(A.delay.delayTime, v / 1000), echoFb: () => set(A.fb.gain, v / 100),
    revMix: () => set(A.revWet.gain, v / 100 * 1.4), revSize: () => { clearTimeout(irT); irT = setTimeout(() => (A.conv.buffer = makeIR(A.ctx, v)), now ? 0 : 150); },
    master: () => set(A.master.gain, v / 100), mrVol: () => set(A.mrG.gain, v / 100), mrKey: () => pr(A.mrPitch, v),
  }[k] || (() => {}))();
}

function persist() { settings.values = { ...V }; saveSettings(); }

export function setValue(k, v) {
  V[k] = +v; apply(k); persist();
  emit('fx:value', { k, v: V[k] });
}
export function applyPreset(i) {
  const keep = Object.fromEntries(PERSONAL.map(k => [k, V[k]]));
  Object.assign(V, presetValues(i), keep);
  settings.preset = i;
  Object.keys(V).forEach(k => apply(k));
  persist();
  emit('fx:preset', i);
  Object.keys(V).forEach(k => emit('fx:value', { k, v: V[k] }));
}
export const resetPreset = () => applyPreset(settings.preset);
export const presetName = () => PRESETS[settings.preset]?.[0] || '사용자 설정';
export const pitchSupported = () => !A || A.worklet;

export function setMonitor(on) {
  if (A) A.mon.gain.setTargetAtTime(on ? 1 : 0, A.ctx.currentTime, 0.02);
}

// ---------- mic ----------
export const mic = { stream: null, src: null, label: '' };

export async function startMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('이 브라우저에서는 마이크를 쓸 수 없어요. 크롬이나 엣지 최신 버전에서 열어 주세요.'), { name: 'Unsupported' });
  const a = await ensureAudio();
  await a.ctx.resume();
  stopMic(true);
  // 기본(PC): 원음 그대로(지연·왜곡 최소).
  // 음성 모드(휴대폰 기본): 휴대폰은 OS의 통화용 처리를 거쳐야 마이크 소리가 제대로 커져서
  // 자동 음량 조절 + 반향 제거를 켜요. 잡음 제거는 노래 소리를 뭉개서 꺼 둬요.
  const vm = voiceMode();
  const c = { echoCancellation: vm, noiseSuppression: false, autoGainControl: vm, latency: 0 };
  if (settings.mic) c.deviceId = { exact: settings.mic };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: c }); }
  catch (e) {
    if (e.name === 'OverconstrainedError' && settings.mic) { settings.mic = ''; saveSettings(); delete c.deviceId; stream = await navigator.mediaDevices.getUserMedia({ audio: c }); }
    else throw e;
  }
  mic.stream = stream;
  mic.src = a.ctx.createMediaStreamSource(stream);
  mic.src.connect(a.inG);
  const tr = stream.getAudioTracks()[0];
  mic.label = tr?.label || '마이크';
  tr?.addEventListener('ended', () => { stopMic(); });
  emit('mic', true);
  return mic;
}
export function stopMic(silent) {
  mic.stream?.getTracks().forEach(t => t.stop());
  mic.src?.disconnect();
  const was = !!mic.stream;
  mic.stream = mic.src = null;
  if (was && !silent) emit('mic', false);
}
export const micOn = () => !!mic.stream;

export function micErrorText(e) {
  if (e?.name === 'NotAllowedError') return '마이크 권한이 거부됐어요. 주소창 왼쪽 자물쇠 아이콘에서 마이크를 "허용"으로 바꾼 뒤 다시 눌러 주세요.';
  if (e?.name === 'NotFoundError') return '연결된 마이크를 찾지 못했어요. 마이크를 꽂고 다시 눌러 주세요.';
  if (e?.name === 'NotReadableError') return '다른 프로그램이 마이크를 쓰고 있어요. 그 프로그램을 끄고 다시 눌러 주세요.';
  return e?.message || '마이크를 켜지 못했어요.';
}

export function latencyMs() {
  if (!A) return 0;
  return Math.round(((A.ctx.baseLatency || 0) + (A.ctx.outputLatency || 0)) * 1000);
}

export async function listDevices() {
  try {
    const ds = await navigator.mediaDevices.enumerateDevices();
    return { inputs: ds.filter(d => d.kind === 'audioinput'), outputs: ds.filter(d => d.kind === 'audiooutput') };
  } catch { return { inputs: [], outputs: [] }; }
}
export async function setOutput(id) {
  settings.out = id; saveSettings();
  if (A?.ctx.setSinkId) await A.ctx.setSinkId(id);
}
export const canPickOutput = () => 'setSinkId' in AudioContext.prototype;

// ---------- MP3 반주 ----------
let mrSrc = null;
export async function connectMediaElement(el) {
  const a = await ensureAudio();
  if (!mrSrc) { mrSrc = a.ctx.createMediaElementSource(el); mrSrc.connect(a.mrPitch); }
  await a.ctx.resume();
}

// ---------- 레벨 측정 ----------
const bufIn = new Float32Array(2048);
export function inputLevel() {
  if (!A || !mic.stream) return 0;
  A.anIn.getFloatTimeDomainData(bufIn);
  let s = 0; for (let i = 0; i < bufIn.length; i++) s += bufIn[i] * bufIn[i];
  const rms = Math.sqrt(s / bufIn.length);
  return Math.max(0, Math.min(1, (20 * Math.log10(rms + 1e-6) + 60) / 60));
}
const bins = new Uint8Array(128);
export function spectrum(n) {
  const out = new Array(n).fill(0);
  if (!A) return out;
  A.anMix.getByteFrequencyData(bins);
  // 낮은 대역 위주로 n칸에 나눠 담기 (로그 비슷하게)
  for (let i = 0; i < n; i++) {
    const a = Math.floor(Math.pow(i / n, 1.6) * 90), b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * 90));
    let m = 0; for (let j = a; j < b; j++) m = Math.max(m, bins[j]);
    out[i] = m / 255;
  }
  return out;
}
