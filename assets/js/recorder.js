// 녹음: 효과가 들어간 내 목소리 + MP3 반주를 하나로 녹음해요. (유튜브 반주는 들어가지 않아요)
import { ensureAudio } from './audio.js';
import { emit } from './util.js';

let mr = null, chunks = [], startedAt = 0, timer = 0, meta = null;

export const isRecording = () => mr?.state === 'recording';
export const elapsed = () => (isRecording() ? (performance.now() - startedAt) / 1000 : 0);

const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';

export async function startRecording(info) {
  if (!window.MediaRecorder) throw new Error('이 브라우저는 녹음을 지원하지 않아요. 크롬이나 엣지에서 열어 주세요.');
  const a = await ensureAudio();
  await a.ctx.resume();
  const mime = pickMime();
  chunks = [];
  meta = info;
  mr = new MediaRecorder(a.rec.stream, mime ? { mimeType: mime, audioBitsPerSecond: 160000 } : undefined);
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  mr.start(1000);
  startedAt = performance.now();
  timer = setInterval(() => emit('rec:tick', elapsed()), 250);
  emit('rec:state', true);
}

// 녹음을 끝내고 { blob, mime, duration, ...info } 를 돌려줘요.
export function stopRecording() {
  return new Promise(res => {
    if (!isRecording()) return res(null);
    const duration = elapsed();
    clearInterval(timer);
    mr.onstop = () => {
      const type = mr.mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type });
      chunks = [];
      emit('rec:state', false);
      res({ ...meta, blob, mime: type, duration, createdAt: Date.now() });
    };
    mr.stop();
  });
}
