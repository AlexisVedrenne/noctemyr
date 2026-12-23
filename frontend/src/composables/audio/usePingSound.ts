import type { PingKind } from 'src/boot/realtime';
import { useLocalAudioMix } from './useLocalAudioMix';
import { toAudioVolume } from 'src/utils/audioVolume';

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

/** One short synthesised tone: quick attack, exponential decay (no file to load). */
function tone(ac: AudioContext, at: number, freq: number, to: number, length: number, gain: number, type: OscillatorType) {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ac.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Small "tick" of a ping, at the Effects volume. Alert = two lower beeps, focus = rising chime. */
export function usePingSound() {
  const { sfxVolume } = useLocalAudioMix();

  function playPingSound(kind: PingKind) {
    const volume = toAudioVolume(sfxVolume.value);
    if (volume <= 0) return;
    const ac = audioContext();
    if (!ac || ac.state !== 'running') return;
    const g = 0.18 * volume;
    const now = ac.currentTime;
    if (kind === 'alert') {
      tone(ac, now, 740, 620, 0.12, g, 'triangle');
      tone(ac, now + 0.14, 740, 620, 0.16, g, 'triangle');
    } else if (kind === 'focus') {
      tone(ac, now, 660, 660, 0.18, g * 0.8, 'sine');
      tone(ac, now + 0.09, 990, 990, 0.28, g, 'sine');
    } else {
      tone(ac, now, 1180, 1560, 0.22, g, 'sine');
    }
  }

  return { playPingSound };
}
