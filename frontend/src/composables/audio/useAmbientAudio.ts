import { loadYouTubeAPI, createYTPlayer, extractYoutubeId } from './ytApiLoader';
import type { YTPlayer } from './ytApiLoader';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { toAudioVolume } from 'src/utils/audioVolume';

export function useAmbientAudio() {
  let audioEl: HTMLAudioElement | null = null;
  let ytContainer: HTMLDivElement | null = null;
  let ytPlayer: YTPlayer | null = null;
  let retryCleanup: (() => void) | null = null;

  function scheduleAutoplayRetry(play: () => void) {
    const handler = () => {
      play();
      retryCleanup?.();
      retryCleanup = null;
    };
    // capture:true = fires before Pixi and any other handler, even if stopPropagation is called
    document.addEventListener('pointerdown', handler, { once: true, capture: true });
    document.addEventListener('keydown', handler, { once: true, capture: true });
    retryCleanup = () => {
      document.removeEventListener('pointerdown', handler, { capture: true });
      document.removeEventListener('keydown', handler, { capture: true });
    };
  }

  function playFile(url: string, volume: number, loop: boolean) {
    const el = new Audio(url);
    el.loop = loop;
    el.volume = toAudioVolume(volume);
    audioEl = el;
    el.play().catch(() => {
      scheduleAutoplayRetry(() => { el.play().catch(() => {}); });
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
      ytPlayer = createYTPlayer(div, videoId, {
        playerVars: { autoplay: 1, controls: 0, mute: 0, ...loopParams },
        events: {
          onReady: (e) => {
            const vol = Math.round(toAudioVolume(volume) * 100);
            e.target.setVolume(vol);
            e.target.playVideo();
            // schedule retry in case YouTube autoplay was blocked
            const player = e.target;
            scheduleAutoplayRetry(() => {
              try { player.setVolume(vol); player.playVideo(); } catch { /* ignore */ }
            });
          },
        },
      });
    });
  }

  function stopAll() {
    retryCleanup?.();
    retryCleanup = null;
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
    const vol = toAudioVolume(v);
    if (audioEl) audioEl.volume = vol;
    if (ytPlayer) {
      try { ytPlayer.setVolume(Math.round(vol * 100)); } catch { /* ignore */ }
    }
  }

  function playStage(stage: MapStageDto) {
    stopAll();
    const vol = stage.ambientVolume ?? 1;
    const loop = stage.ambientAudioLoop ?? true;
    if (stage.ambientAudioFileId) {
      playFile(mediaUrl(stage.ambientAudioFileId), vol, loop);
    } else if (stage.ambientAudioYoutubeUrl) {
      playYoutube(stage.ambientAudioYoutubeUrl, vol, loop);
    }
  }

  return { playStage, stopAll, setVolume };
}
