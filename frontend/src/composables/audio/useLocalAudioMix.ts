import { ref, watch } from 'vue';

const MUSIC_VOL_KEY = 'noctaris_music_volume';
const AMBIENT_VOL_KEY = 'noctaris_ambient_volume';
const WEATHER_VOL_KEY = 'noctaris_weather_volume';
const SFX_VOL_KEY = 'noctaris_sfx_volume';

function readFloat(key: string, fallback: number): number {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  const v = parseFloat(raw);
  return isNaN(v) ? fallback : Math.max(0, Math.min(1, v));
}

const musicVolume = ref(readFloat(MUSIC_VOL_KEY, 1));
const ambientVolume = ref(readFloat(AMBIENT_VOL_KEY, 1));
const weatherVolume = ref(readFloat(WEATHER_VOL_KEY, 0.7));
const sfxVolume = ref(readFloat(SFX_VOL_KEY, 0.7));

watch(musicVolume, (v) => localStorage.setItem(MUSIC_VOL_KEY, String(v)));
watch(ambientVolume, (v) => localStorage.setItem(AMBIENT_VOL_KEY, String(v)));
watch(weatherVolume, (v) => localStorage.setItem(WEATHER_VOL_KEY, String(v)));
watch(sfxVolume, (v) => localStorage.setItem(SFX_VOL_KEY, String(v)));

export function useLocalAudioMix() {
  return { musicVolume, ambientVolume, weatherVolume, sfxVolume };
}
