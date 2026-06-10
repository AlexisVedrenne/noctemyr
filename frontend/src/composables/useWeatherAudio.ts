import type { WeatherType } from 'src/pixi/WeatherLayer';
import { toAudioVolume } from 'src/utils/audioVolume';

// Maps weather type → ambient loop sound file in /sounds/weather/
const WEATHER_SOUNDS: Partial<Record<WeatherType, string>> = {
  rain_light: 'rain_light.mp3',
  rain_heavy: 'rain_heavy.mp3',
  storm:      'storm.mp3',
  fog:        'fog.mp3',
  wind:       'wind.mp3',
  snow:       'snow.mp3',
  blizzard:   'blizzard.mp3',
  sandstorm:  'sandstorm.mp3',
  ash:        'ash.mp3',
};

const THUNDER_FILE = '/sounds/weather/thunder.mp3';

export function useWeatherAudio() {
  let loopEl: HTMLAudioElement | null = null;

  function _effectiveVolume(stageVol: number, localVol: number): number {
    return toAudioVolume(stageVol * localVol);
  }

  function play(type: WeatherType, soundEnabled: boolean, stageVol: number, localVol: number): void {
    stopAll();
    if (!soundEnabled || type === 'none') return;
    const file = WEATHER_SOUNDS[type];
    if (!file) return;
    loopEl = new Audio(`/sounds/weather/${file}`);
    loopEl.loop = true;
    loopEl.volume = _effectiveVolume(stageVol, localVol);
    loopEl.play().catch(() => {
      // Autoplay may be blocked until first user interaction — ignored
    });
  }

  function stopAll(): void {
    if (loopEl) {
      loopEl.pause();
      loopEl.src = '';
      loopEl = null;
    }
  }

  function setVolume(stageVol: number, localVol: number): void {
    if (loopEl) loopEl.volume = _effectiveVolume(stageVol, localVol);
  }

  /** Play a one-shot thunder clap. Called by WeatherLayer.onThunder. */
  function playThunder(stageVol: number, localVol: number): void {
    const el = new Audio(THUNDER_FILE);
    el.volume = _effectiveVolume(stageVol, localVol);
    el.play().catch(() => { /* ignore */ });
  }

  return { play, stopAll, setVolume, playThunder };
}
