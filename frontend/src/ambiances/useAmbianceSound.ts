/**
 * The app's single sound engine for ambiances and interface sounds.
 *
 * - Off until the user turns it on (remembered). Browsers refuse audio without a
 *   gesture: a remembered "on" wakes up on the first click or key of the page.
 * - Volumes are the player's existing ones (useLocalAudioMix): music → harp + pad,
 *   ambient → scene sounds, sfx → interface sounds.
 * - Silent while the tab is hidden.
 */
import { ref, watch } from 'vue';
import { useLocalAudioMix } from 'src/composables/audio/useLocalAudioMix';
import { toAudioVolume } from 'src/utils/audioVolume';
import { SoundEngine, type SfxName } from './soundEngine';
import type { MoodKey } from './moods';

const ENABLED_KEY = 'noctaris_sound_enabled';

const engine = new SoundEngine();
const enabled = ref(localStorage.getItem(ENABLED_KEY) === 'true');
/** Ambiance wanted by the page on screen, played whenever the sound is on. */
const wanted = ref<MoodKey | null>(null);
let wired = false;

function wire(): void {
  if (wired) return;
  wired = true;
  const { musicVolume, ambientVolume, sfxVolume } = useLocalAudioMix();
  watch(musicVolume, (v) => engine.setLevel('music', toAudioVolume(v)), { immediate: true });
  watch(ambientVolume, (v) => engine.setLevel('ambient', toAudioVolume(v)), { immediate: true });
  watch(sfxVolume, (v) => engine.setLevel('sfx', toAudioVolume(v)), { immediate: true });
  watch(enabled, (on) => localStorage.setItem(ENABLED_KEY, String(on)));

  document.addEventListener('visibilitychange', () => {
    if (enabled.value) engine.setAudible(!document.hidden);
  });

  // Remembered "on": wait for the first gesture of the page before starting.
  if (enabled.value) {
    const wake = () => {
      removeEventListener('pointerdown', wake, true);
      removeEventListener('keydown', wake, true);
      if (enabled.value) turnOn();
    };
    addEventListener('pointerdown', wake, true);
    addEventListener('keydown', wake, true);
  }
}

function turnOn(): void {
  engine.start();
  engine.setAudible(!document.hidden);
  engine.playMood(wanted.value);
}

/** On / off. Call it from a click or a key: that is what lets the browser play. */
function setEnabled(on: boolean): void {
  enabled.value = on;
  if (on) {
    turnOn();
    engine.play('gong');
  } else {
    engine.playMood(null);
    engine.setAudible(false);
  }
}

/** The ambiance of the page on screen (null = none). Cross-fades when it changes. */
function setAmbiance(key: MoodKey | null): void {
  wanted.value = key;
  if (enabled.value && engine.started && !previewing.value) engine.playMood(key);
}

const previewing = ref<MoodKey | null>(null);

/**
 * Listens to an ambiance (an "Écouter" button): plays it even when the sound is off,
 * since the click is the user's consent; null stops and puts things back as they were.
 */
function preview(key: MoodKey | null): void {
  previewing.value = key;
  if (key) {
    engine.start();
    engine.setAudible(!document.hidden);
    engine.playMood(key);
    return;
  }
  if (enabled.value && engine.started) engine.playMood(wanted.value);
  else {
    engine.playMood(null);
    engine.setAudible(false);
  }
}

/** An interface sound, if the sound is on. */
function play(name: SfxName): void {
  if (enabled.value && engine.started) engine.play(name);
}

export function useAmbianceSound() {
  wire();
  return { enabled, setEnabled, setAmbiance, play, preview, previewing };
}
