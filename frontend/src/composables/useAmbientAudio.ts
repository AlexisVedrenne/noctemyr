import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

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
  };
}

interface YTPlayer {
  setVolume(v: number): void;
  playVideo(): void;
  destroy(): void;
}

let ytApiLoaded = false;
let ytApiLoading = false;
const ytCallbacks: Array<() => void> = [];

function loadYouTubeAPI(cb: () => void) {
  if (ytApiLoaded) { cb(); return; }
  ytCallbacks.push(cb);
  if (ytApiLoading) return;
  ytApiLoading = true;
  (window as unknown as YTWindow).onYouTubeIframeAPIReady = () => {
    ytApiLoaded = true;
    ytCallbacks.forEach((f) => f());
    ytCallbacks.length = 0;
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}

function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

export function useAmbientAudio() {
  let audioEl: HTMLAudioElement | null = null;
  let ytContainer: HTMLDivElement | null = null;
  let ytPlayer: YTPlayer | null = null;

  function playFile(url: string, volume: number, loop: boolean) {
    audioEl = new Audio(url);
    audioEl.loop = loop;
    audioEl.volume = Math.max(0, Math.min(1, volume));
    audioEl.play().catch(() => {
      // Autoplay blocked — will play on first user interaction
    });
  }

  function playYoutube(url: string, volume: number, loop: boolean) {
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
        },
      });
    });
  }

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

  function setVolume(v: number) {
    const clamped = Math.max(0, Math.min(1, v));
    if (audioEl) audioEl.volume = clamped;
    if (ytPlayer) {
      try { ytPlayer.setVolume(Math.round(clamped * 100)); } catch { /* ignore */ }
    }
  }

  function playStage(stage: MapStageDto, apiBase: string) {
    stopAll();
    const vol = stage.ambientVolume ?? 1;
    const loop = stage.ambientAudioLoop ?? true;
    if (stage.ambientAudioFileId) {
      playFile(`${apiBase}/media/file/${stage.ambientAudioFileId}`, vol, loop);
    } else if (stage.ambientAudioYoutubeUrl) {
      playYoutube(stage.ambientAudioYoutubeUrl, vol, loop);
    }
  }

  return { playStage, stopAll, setVolume };
}
