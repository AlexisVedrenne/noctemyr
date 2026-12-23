import { useLocalAudioMix } from './useLocalAudioMix';
import { toAudioVolume } from 'src/utils/audioVolume';
import { playMagicDoor } from 'src/audio/doorSynth';

export type DoorSoundPreset = 'wood' | 'metal' | 'stone' | 'magic' | 'cell';

export function useDoorSound() {
  const { sfxVolume } = useLocalAudioMix();

  function playDoorSound(preset: string | null | undefined, isOpening: boolean): void {
    if (!preset) return;
    const volume = toAudioVolume(sfxVolume.value);
    // The magic door is generated in the browser; the others are recordings (CC0, see NOTICE.md).
    if (preset === 'magic') return playMagicDoor(isOpening, volume);
    const action = isOpening ? 'open' : 'close';
    const audio = new Audio(`/sounds/door/${preset}-${action}.mp3`);
    audio.volume = volume;
    audio.play().catch(() => {
      // File not found or autoplay blocked — silent fail
    });
  }

  return { playDoorSound };
}
