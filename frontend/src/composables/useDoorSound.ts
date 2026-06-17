import { useLocalAudioMix } from './useLocalAudioMix';
import { toAudioVolume } from 'src/utils/audioVolume';

export type DoorSoundPreset = 'wood' | 'metal' | 'stone' | 'magic' | 'cell';

export function useDoorSound() {
  const { sfxVolume } = useLocalAudioMix();

  function playDoorSound(preset: string | null | undefined, isOpening: boolean): void {
    if (!preset) return;
    const action = isOpening ? 'open' : 'close';
    const audio = new Audio(`/sounds/door/${preset}-${action}.mp3`);
    audio.volume = toAudioVolume(sfxVolume.value);
    audio.play().catch(() => {
      // File not found or autoplay blocked — silent fail
    });
  }

  return { playDoorSound };
}
