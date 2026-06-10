import { loadYouTubeAPI, createYTPlayer, extractYoutubeId } from './ytApiLoader';
import type { YTPlayer } from './ytApiLoader';
import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { toAudioVolume } from 'src/utils/audioVolume';

// Module-level singleton — one active track at a time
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
  audioEl.volume = toAudioVolume(volume);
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

    ytPlayer = createYTPlayer(div, videoId, {
      playerVars: { autoplay: 1, controls: 0, mute: 0, ...loopParams },
      events: {
        onReady: (e) => {
          e.target.setVolume(Math.round(toAudioVolume(volume) * 100));
          e.target.playVideo();
        },
        onStateChange: (e) => {
          if (e.data === 0 && !loop && onEnded) onEnded();
        },
      },
    });
  });
}

export function usePlaylistAudio() {
  function play(track: PlaylistTrackDto, volume: number, loop: boolean, onEnded?: () => void) {
    stopAll();
    if (track.sourceType === 'file' && track.mediaFileId) {
      playFile(mediaUrl(track.mediaFileId), volume, loop, onEnded);
    } else if (track.sourceType === 'youtube' && track.youtubeUrl) {
      playYoutube(track.youtubeUrl, volume, loop, onEnded);
    }
  }

  function stop() {
    stopAll();
  }

  function setVolume(v: number) {
    const vol = toAudioVolume(v);
    if (audioEl) audioEl.volume = vol;
    if (ytPlayer) {
      try { ytPlayer.setVolume(Math.round(vol * 100)); } catch { /* ignore */ }
    }
  }

  return { play, stop, setVolume };
}
