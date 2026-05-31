import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

let ytApiLoaded = false;
let ytApiLoading = false;
const ytCallbacks: Array<() => void> = [];

function loadYouTubeAPI(cb: () => void) {
  if (ytApiLoaded) { cb(); return; }
  ytCallbacks.push(cb);
  if (ytApiLoading) return;
  ytApiLoading = true;
  (window as any).onYouTubeIframeAPIReady = () => {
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
  let ytPlayer: any = null;

  function playFile(url: string, volume: number) {
    audioEl = new Audio(url);
    audioEl.loop = true;
    audioEl.volume = Math.max(0, Math.min(1, volume));
    audioEl.play().catch(() => {
      // Autoplay blocked — will play on first user interaction
    });
  }

  function playYoutube(url: string, volume: number) {
    const videoId = extractYoutubeId(url);
    if (!videoId) return;

    loadYouTubeAPI(() => {
      ytContainer = document.createElement('div');
      ytContainer.style.cssText =
        'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;top:-9999px;left:-9999px';
      document.body.appendChild(ytContainer);
      const div = document.createElement('div');
      ytContainer.appendChild(div);

      ytPlayer = new (window as any).YT.Player(div, {
        videoId,
        playerVars: { autoplay: 1, loop: 1, playlist: videoId, controls: 0, mute: 0 },
        events: {
          onReady: (e: any) => {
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
    if (stage.ambientAudioFileId) {
      playFile(`${apiBase}/media/file/${stage.ambientAudioFileId}`, vol);
    } else if (stage.ambientAudioYoutubeUrl) {
      playYoutube(stage.ambientAudioYoutubeUrl, vol);
    }
  }

  return { playStage, stopAll, setVolume };
}
