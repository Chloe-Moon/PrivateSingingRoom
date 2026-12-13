// 유튜브 반주: IFrame Player API로 재생해요. (소리는 효과·녹음에 들어가지 않음)
import { CONFIG } from './config.js';
import { emit } from './util.js';

export const ytId = s => {
  s = String(s || '').trim();
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
};
export const looksLikeUrl = s => /youtu\.?be|^https?:\/\//i.test(String(s).trim());
export const thumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const searchUrl = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent((q + ' MR 노래방').trim());
export const hasSearchApi = () => !!CONFIG.ytApiKey;

// 영상 제목 (oEmbed). 실패하면 null → 재생이 시작되면 플레이어에서 다시 가져와요.
export async function fetchTitle(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, channel: j.author_name };
  } catch { return null; }
}

// YouTube Data API 검색 (키가 있을 때만)
export async function search(q) {
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  Object.entries({ part: 'snippet', type: 'video', maxResults: 10, videoEmbeddable: 'true', regionCode: 'KR', relevanceLanguage: 'ko', q: q + ' MR', key: CONFIG.ytApiKey })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u);
  if (!r.ok) throw new Error('유튜브 검색이 지금 안 돼요. 잠시 뒤 다시 해 보세요.');
  const j = await r.json();
  const txt = s => { const d = document.createElement('textarea'); d.innerHTML = s; return d.value; };
  return (j.items || []).map(it => ({ vid: it.id.videoId, title: txt(it.snippet.title), channel: txt(it.snippet.channelTitle) }));
}

let apiP = null;
function loadApi() {
  return (apiP ||= new Promise((res, rej) => {
    if (window.YT?.Player) return res();
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiP = null; rej(new Error('유튜브 플레이어를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); };
    document.head.appendChild(s);
  }));
}

let player = null, readyP = null, host = null, curId = null, vol = 80;

export function mount(el) { host = el; }

export async function load(id, autoplay = true) {
  curId = id;
  await loadApi();
  if (player && readyP) {
    await readyP;
    autoplay ? player.loadVideoById(id) : player.cueVideoById(id);
    clearError();
    return;
  }
  host.innerHTML = '<div id="ytP"></div>';
  const pv = { playsinline: 1, rel: 0, autoplay: autoplay ? 1 : 0, modestbranding: 1 };
  if (location.protocol !== 'file:') pv.origin = location.origin;
  readyP = new Promise(res => {
    player = new YT.Player('ytP', {
      videoId: id, playerVars: pv,
      events: {
        onReady: () => { player.setVolume(vol); res(); },
        onStateChange: e => {
          emit('yt:state', e.data);
          if (e.data === YT.PlayerState.PLAYING) {
            const d = player.getVideoData?.();
            if (d?.title) emit('yt:title', { id: d.video_id || curId, title: d.title, channel: d.author });
          }
        },
        onError: e => showError(e.data),
      },
    });
  });
  await readyP;
}

function clearError() { host?.querySelector('.yt-msg')?.remove(); }
function showError(code) {
  clearError();
  const why = code === 101 || code === 150 ? '이 영상은 주인이 다른 사이트에서 재생을 막아 뒀어요. 다른 MR 영상을 골라 주세요.'
    : code === 153 ? '유튜브가 이 주소에서의 재생을 막았어요(오류 153).'
    : code === 100 ? '영상을 찾을 수 없어요. 삭제됐거나 비공개일 수 있어요.'
    : `영상을 재생하지 못했어요(오류 ${code}).`;
  const box = document.createElement('div');
  box.className = 'yt-msg';
  const p = document.createElement('p'); p.style.margin = '0'; p.textContent = why;
  const a = document.createElement('a'); a.href = 'https://www.youtube.com/watch?v=' + curId; a.target = '_blank'; a.rel = 'noopener'; a.textContent = '유튜브에서 열기';
  box.append(p, a);
  host.appendChild(box);
  emit('yt:error', code);
}

export const play = () => player?.playVideo?.();
export const pause = () => player?.pauseVideo?.();
export const stop = () => { player?.stopVideo?.(); clearError(); };
export const seekStart = () => player?.seekTo?.(0, true);
export const isPlaying = () => player?.getPlayerState?.() === 1;
export function setVolume(v) { vol = Math.max(0, Math.min(100, Math.round(v))); player?.setVolume?.(vol); }
