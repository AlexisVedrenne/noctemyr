import type { WeatherType } from 'src/pixi/WeatherLayer';
import { toAudioVolume } from 'src/utils/audioVolume';
import { startWeatherLoop, type WeatherLoop } from 'src/audio/weatherSynth';

/**
 * Weather sound: the ambience loop is generated in the browser (src/audio/weatherSynth),
 * the thunder at each lightning flash is a recording (CC-BY 4.0, see NOTICE.md).
 */
const THUNDER_FILE = '/sounds/weather/thunder.mp3';

export function useWeatherAudio() {
  let loop: WeatherLoop | null = null;

  function _effectiveVolume(stageVol: number, localVol: number): number {
    return toAudioVolume(stageVol * localVol);
  }

  function play(type: WeatherType, soundEnabled: boolean, stageVol: number, localVol: number): void {
    stopAll();
    if (!soundEnabled || type === 'none') return;
    loop = startWeatherLoop(type, _effectiveVolume(stageVol, localVol));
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
    const el = new Audio(THUNDER_FILE);
    el.volume = _effectiveVolume(stageVol, localVol);
    el.play().catch(() => { /* ignore */ });
  }

  return { play, stopAll, setVolume, playThunder };
}
