import { loadYouTubeAPI, createYTPlayer, extractYoutubeId } from './ytApiLoader';
import type { YTPlayer } from './ytApiLoader';
import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { toAudioVolume } from 'src/utils/audioVolume';

// Module-level singleton — one active track at a time
let audioEl: HTMLAudioElement | null = null;
let ytContainer: HTMLDivElement | null = null;
let ytPlayer: YTPlayer | null = null;
// Loop and end callback of the track playing: the loop can change while it plays.
let currentLoop = false;
let currentOnEnded: (() => void) | undefined;
let retryCleanup: (() => void) | null = null;

function clearRetry() {
  retryCleanup?.();
  retryCleanup = null;
}

/** The browser refused to start the sound (autoplay policy): try again on the first click or key. */
function scheduleAutoplayRetry(play: () => void) {
  clearRetry();
  const handler = () => { clearRetry(); play(); };
  // capture: before Pixi and any handler that stops the event
  document.addEventListener('pointerdown', handler, { once: true, capture: true });
  document.addEventListener('keydown', handler, { once: true, capture: true });
  retryCleanup = () => {
    document.removeEventListener('pointerdown', handler, { capture: true });
    document.removeEventListener('keydown', handler, { capture: true });
  };
}

function stopAll() {
  clearRetry();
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

function onTrackEnded(restart: () => void) {
  if (currentLoop) restart();
  else currentOnEnded?.();
}

function playFile(url: string, volume: number, startAt: number) {
  const el = new Audio(url);
  audioEl = el;
  el.volume = toAudioVolume(volume);
  el.addEventListener('ended', () => onTrackEnded(() => { el.currentTime = 0; void el.play().catch(() => {}); }));
  // Resume where the others are (a looping track wraps around its length).
  if (startAt > 0) {
    el.addEventListener('loadedmetadata', () => {
      const d = el.duration;
      if (Number.isFinite(d) && d > 0) el.currentTime = currentLoop ? startAt % d : Math.min(startAt, d);
    }, { once: true });
  }
  el.play().catch(() => scheduleAutoplayRetry(() => { if (audioEl === el) void el.play().catch(() => {}); }));
}

function playYoutube(url: string, volume: number, startAt: number) {
  const videoId = extractYoutubeId(url);
  if (!videoId) return;
  loadYouTubeAPI(() => {
    ytContainer = document.createElement('div');
    ytContainer.style.cssText =
      'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;top:-9999px;left:-9999px';
    document.body.appendChild(ytContainer);
    const div = document.createElement('div');
    ytContainer.appendChild(div);
    let started = false;
    ytPlayer = createYTPlayer(div, videoId, {
      playerVars: { autoplay: 1, controls: 0, mute: 0, start: Math.floor(startAt) },
      events: {
        onReady: (e) => {
          const player = e.target;
          player.setVolume(Math.round(toAudioVolume(volume) * 100));
          player.playVideo();
          // Still not playing after a moment: blocked by the browser, retry on the first interaction.
          setTimeout(() => {
            if (!started && ytPlayer === player) scheduleAutoplayRetry(() => { try { player.playVideo(); } catch { /* ignore */ } });
          }, 1500);
        },
        onStateChange: (e) => {
          if (e.data === 1) started = true; // playing
          if (e.data === 0) {
            const player = ytPlayer;
            onTrackEnded(() => { try { player?.seekTo(0, true); player?.playVideo(); } catch { /* ignore */ } });
          }
        },
      },
    });
  });
}

export function usePlaylistAudio() {
  /** Plays a track for this client, from `startAt` seconds (a page opened during the session). */
  function play(track: PlaylistTrackDto, volume: number, loop: boolean, onEnded?: () => void, startAt = 0) {
    stopAll();
    currentLoop = loop;
    currentOnEnded = onEnded;
    if (track.sourceType === 'file' && track.mediaFileId) {
      playFile(mediaUrl(track.mediaFileId), volume, startAt);
    } else if (track.sourceType === 'youtube' && track.youtubeUrl) {
      playYoutube(track.youtubeUrl, volume, startAt);
    }
  }

  function stop() {
    stopAll();
  }

  /** Loop changed while playing: applies at the end of the current play-through. */
  function setLoop(loop: boolean) {
    currentLoop = loop;
  }

  function setVolume(v: number) {
    const vol = toAudioVolume(v);
    if (audioEl) audioEl.volume = vol;
    if (ytPlayer) {
      try { ytPlayer.setVolume(Math.round(vol * 100)); } catch { /* ignore */ }
    }
  }

  return { play, stop, setLoop, setVolume };
}
