import { ref } from 'vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useLocalAudioMix } from 'src/composables/audio/useLocalAudioMix';

// One preview for the whole app: starting another file stops the previous one.
let audio: HTMLAudioElement | null = null;
const playingId = ref<string | null>(null);

function stop() {
  audio?.pause();
  audio = null;
  playingId.value = null;
}

/** Listen to a media file before picking it (local only, at the music volume). */
export function useAudioPreview() {
  const { musicVolume } = useLocalAudioMix();

  function toggle(fileId: string) {
    if (playingId.value === fileId) { stop(); return; }
    stop();
    const el = new Audio(mediaUrl(fileId));
    el.volume = musicVolume.value;
    el.addEventListener('ended', () => { if (audio === el) stop(); });
    audio = el;
    playingId.value = fileId;
    el.play().catch(() => { if (audio === el) stop(); });
  }

  return { playingId, toggle, stop };
}
