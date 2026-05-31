import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';

interface YTWindow extends Window {
  onYouTubeIframeAPIReady: () => void;
  YT: {
    Player: new (el: HTMLElement, opts: YTPlayerOptions) => YTPlayer;
  };
}

interface YTPlayerOptions {
  videoId: string;
  playerVars: Record<string, number | string>;
  events: {
    onReady?: (e: { target: YTPlayer }) => void;
    onStateChange?: (e: { data: number }) => void;
  };
}

interface YTPlayer {
  setVolume(v: number): void;
  playVideo(): void;
  stopVideo(): void;
  destroy(): void;
}

// Shared with useAmbientAudio — single YouTube API load
declare global {
  interface Window {
    _ytApiLoaded?: boolean;
    _ytApiLoading?: boolean;
    _ytCallbacks?: Array<() => void>;
  }
}

function loadYouTubeAPI(cb: () => void) {
  if (window._ytApiLoaded) { cb(); return; }
  window._ytCallbacks = window._ytCallbacks ?? [];
  window._ytCallbacks.push(cb);
  if (window._ytApiLoading) return;
  window._ytApiLoading = true;
  (window as unknown as YTWindow).onYouTubeIframeAPIReady = () => {
    window._ytApiLoaded = true;
    window._ytCallbacks?.forEach((f) => f());
    window._ytCallbacks = [];
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}

function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

// Module-level state — singleton
let audioEl: HTMLAudioElement | null = null;
let ytContainer: HTMLDivElement | null = null;
let ytPlayer: YTPlayer | null = null;

function stopAll() {
  if (audioEl) {
    audioEl.pause();
    audioEl.src = '';
    audioEl = null;
  }
  if (ytPlayer) {
    try { ytPlayer.destroy(); } catch { /* ignore */ }
    ytPlayer = null;
  }
  if (ytContainer) {
    ytContainer.remove();
    ytContainer = null;
  }
}

function playFile(url: string, volume: number, loop: boolean, onEnded?: () => void) {
  audioEl = new Audio(url);
  audioEl.loop = loop;
  audioEl.volume = Math.max(0, Math.min(1, volume));
  if (!loop && onEnded) {
    audioEl.addEventListener('ended', onEnded, { once: true });
  }
  audioEl.play().catch(() => { /* autoplay blocked */ });
}

function playYoutube(url: string, volume: number, loop: boolean, onEnded?: () => void) {
  const videoId = extractYoutubeId(url);
  if (!videoId) return;

  loadYouTubeAPI(() => {
    ytContainer = document.createElement('div');
    ytContainer.style.cssText =
      'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;top:-9999px;left:-9999px';
    document.body.appendChild(ytContainer);
    const div = document.createElement('div');
    ytContainer.appendChild(div);

    const loopParams: Record<string, number | string> = loop
      ? { loop: 1, playlist: videoId }
      : {};

    ytPlayer = new (window as unknown as YTWindow).YT.Player(div, {
      videoId,
      playerVars: { autoplay: 1, controls: 0, mute: 0, ...loopParams },
      events: {
        onReady: (e) => {
          e.target.setVolume(Math.round(Math.max(0, Math.min(1, volume)) * 100));
          e.target.playVideo();
        },
        onStateChange: (e) => {
          // state 0 = ended
          if (e.data === 0 && !loop && onEnded) onEnded();
        },
      },
    });
  });
}

export function usePlaylistAudio() {
  function play(track: PlaylistTrackDto, volume: number, loop: boolean, apiBase: string, onEnded?: () => void) {
    stopAll();
    if (track.sourceType === 'file' && track.mediaFileId) {
      playFile(`${apiBase}/media/file/${track.mediaFileId}`, volume, loop, onEnded);
    } else if (track.sourceType === 'youtube' && track.youtubeUrl) {
      playYoutube(track.youtubeUrl, volume, loop, onEnded);
    }
  }

  function stop() {
    stopAll();
  }

  function setVolume(v: number) {
    const clamped = Math.max(0, Math.min(1, v));
    if (audioEl) audioEl.volume = clamped;
    if (ytPlayer) {
      try { ytPlayer.setVolume(Math.round(clamped * 100)); } catch { /* ignore */ }
    }
  }

  return { play, stop, setVolume };
}
