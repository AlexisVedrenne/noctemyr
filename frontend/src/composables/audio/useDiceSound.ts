import { useLocalAudioMix } from './useLocalAudioMix';
import { toAudioVolume } from 'src/utils/audioVolume';

export function useDiceSound() {
  const { sfxVolume } = useLocalAudioMix();

  function playDiceSound(): void {
    const audio = new Audio('/sounds/dice/roll.mp3');
    audio.volume = toAudioVolume(sfxVolume.value);
    audio.play().catch(() => {});
  }

  return { playDiceSound };
}
