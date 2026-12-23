import type { WeatherType } from 'src/pixi/weather/weatherTypes';
import { toAudioVolume } from 'src/utils/audioVolume';
import { startWeatherLoop, type WeatherLoop } from 'src/audio/weatherSynth';
import { audioContext } from 'src/audio/synthCore';

/**
 * Weather sound: the ambience loop is generated in the browser (src/audio/weatherSynth),
 * the thunder at each lightning flash is a recording (CC-BY 4.0, see NOTICE.md).
 */
const THUNDER_FILE = '/sounds/weather/thunder.mp3';
/** The recording opens on ~1.85 s of faint rumble before the clap: start just before it. */
const THUNDER_OFFSET_S = 1.7;

/** Decoded once per page, shared by every clap (no reload, no wait at each flash). */
let thunderBuffer: Promise<AudioBuffer> | null = null;

function loadThunder(): Promise<AudioBuffer> {
  if (!thunderBuffer) {
    thunderBuffer = fetch(THUNDER_FILE)
      .then((r) => r.arrayBuffer())
      .then((b) => audioContext().decodeAudioData(b))
      .catch((e: unknown) => {
        thunderBuffer = null;
        throw e;
      });
  }
  return thunderBuffer;
}

export function useWeatherAudio() {
  let loop: WeatherLoop | null = null;

  function _effectiveVolume(stageVol: number, localVol: number): number {
    return toAudioVolume(stageVol * localVol);
  }

  function play(type: WeatherType, soundEnabled: boolean, stageVol: number, localVol: number): void {
    stopAll();
    if (!soundEnabled || type === 'none') return;
    loop = startWeatherLoop(type, _effectiveVolume(stageVol, localVol));
    // Storm: decode the clap now, so the first flash is not late.
    if (type === 'storm') void loadThunder().catch(() => {});
  }

  function stopAll(): void {
    loop?.stop();
    loop = null;
  }

  function setVolume(stageVol: number, localVol: number): void {
    loop?.setVolume(_effectiveVolume(stageVol, localVol));
  }

  /** Play a one-shot thunder clap. Called by WeatherLayer.onThunder. */
  function playThunder(stageVol: number, localVol: number): void {
    const volume = _effectiveVolume(stageVol, localVol);
    if (volume <= 0) return;
    loadThunder()
      .then((buffer) => {
        const ctx = audioContext();
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const g = ctx.createGain();
        g.gain.value = volume;
        src.connect(g).connect(ctx.destination);
        src.start(0, Math.min(THUNDER_OFFSET_S, buffer.duration));
      })
      .catch(() => { /* ignore */ });
  }

  return { play, stopAll, setVolume, playThunder };
}
