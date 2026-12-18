/**
 * Magic door, generated in the browser: a shimmering arpeggio, rising when it
 * opens, falling when it closes (two tunings, chosen by ear on 18 Dec. 2026).
 */
import { audioContext, gain, filter, noiseBuffer, reverb } from './synthCore';

const OPEN_NOTES = [587.33, 739.99, 880, 1108.73, 1318.51, 1760];
const CLOSE_NOTES = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];

export function playMagicDoor(isOpening: boolean, volume: number): void {
  const c = audioContext();
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(c.destination);
  const rev = reverb(out);
  const t = c.currentTime + 0.02;
  const notes = isOpening ? OPEN_NOTES : [...CLOSE_NOTES].reverse();
  const step = isOpening ? 0.065 : 0.09;
  notes.forEach((f, i) => {
    const at = t + i * step;
    [1, 1.003].forEach((detune, k) => {
      const o = c.createOscillator();
      o.type = k ? 'triangle' : 'sine';
      o.frequency.value = f * detune;
      const g = gain(0);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.09, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      o.connect(g);
      g.connect(out);
      g.connect(rev);
      o.start(at);
      o.stop(at + 1);
    });
  });
  const s = c.createBufferSource();
  s.buffer = noiseBuffer('white');
  const sg = gain(0);
  sg.gain.setValueAtTime(0, t);
  sg.gain.linearRampToValueAtTime(0.05, t + 0.15);
  sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  s.connect(filter('highpass', 6000)).connect(sg);
  sg.connect(rev);
  sg.connect(out);
  s.start(t, Math.random() * 3);
  s.stop(t + 1);
  setTimeout(() => out.disconnect(), 4500);
}
