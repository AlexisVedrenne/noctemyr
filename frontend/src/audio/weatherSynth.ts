/**
 * Weather ambience generated in the browser (no recorded file). Chosen by ear
 * on 18 Dec. 2026 against the old Pixabay loops, which could not be published.
 *
 * Techniques: rain = filtered noise layers + tiny resonant "bubble" drops
 * (Farnell, Designing Sound; Audiokinetic rain layering); wind = band-passed
 * brown noise whose centre and level wander (gusts); blizzard / sandstorm / ash
 * add hiss, grains or ember crackles. Thunder stays a recording (played at each
 * lightning flash by useWeatherAudio), so the storm loop has none of its own.
 */
import type { WeatherType } from 'src/pixi/weather/weatherTypes';
import { audioContext, every, filter, gain, noise, tick, wander, type SynthVoice } from './synthCore';

type Builder = (v: SynthVoice, out: GainNode) => void;

/** One raindrop: a tiny resonant bubble (rising sine chirp, 8-25 ms), panned at random. */
function drop(dest: AudioNode, level: number, lo: number, hi: number): void {
  const c = audioContext();
  const t = c.currentTime + Math.random() * 0.02;
  const o = c.createOscillator();
  const g = c.createGain();
  const p = c.createStereoPanner();
  const f = lo + Math.random() * (hi - lo);
  const d = 0.008 + Math.random() * 0.017;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * (1.4 + Math.random() * 0.8), t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level * (0.3 + Math.random() * 0.7), t + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  p.pan.value = Math.random() * 2 - 1;
  o.connect(g).connect(p).connect(dest);
  o.start(t);
  o.stop(t + d + 0.02);
}

interface RainOptions { hiss: number; highpass: number; body: number; drops: number; dropLevel: number; rate: number }

function rain(v: SynthVoice, out: GainNode, o: RainOptions): void {
  const a = noise('pink');
  const hiss = gain(o.hiss);
  a.connect(filter('highpass', o.highpass)).connect(filter('lowpass', 9000)).connect(hiss).connect(out);
  wander(hiss.gain, o.hiss * 0.75, o.hiss * 1.15, 1.5, 4, v);
  const b = noise('brown');
  const body = gain(o.body);
  b.connect(filter('lowpass', 700)).connect(body).connect(out);
  wander(body.gain, o.body * 0.7, o.body * 1.2, 2, 5, v);
  v.sources.push(a, b);
  every(o.rate * 0.5, o.rate * 1.5, () => { for (let i = 0; i < o.drops; i++) drop(out, o.dropLevel, 1800, 5200); }, v);
}

interface WindOptions { level: number; lo: number; hi: number; q: number; whistle?: number; gustSec: number }

function wind(v: SynthVoice, out: GainNode, o: WindOptions): void {
  const n = noise('brown');
  const bp = filter('bandpass', (o.lo + o.hi) / 2, o.q);
  const g = gain(o.level);
  n.connect(bp).connect(g).connect(out);
  v.sources.push(n);
  wander(bp.frequency, o.lo, o.hi, o.gustSec * 0.5, o.gustSec * 1.5, v);
  wander(g.gain, o.level * 0.35, o.level, o.gustSec * 0.6, o.gustSec * 1.4, v);
  if (o.whistle) {
    const w = noise('white');
    const wb = filter('bandpass', 1400, 18);
    const wg = gain(o.whistle);
    w.connect(wb).connect(wg).connect(out);
    v.sources.push(w);
    wander(wb.frequency, 900, 2200, 2, 5, v);
    wander(wg.gain, 0, o.whistle, 1.5, 4, v);
  }
}

const HEAVY_RAIN: RainOptions = { hiss: 0.42, highpass: 900, body: 0.22, drops: 6, dropLevel: 0.07, rate: 45 };

const BUILDERS: Partial<Record<WeatherType, Builder>> = {
  // Light rain = the heavy one, finer: brighter hiss, little body, fewer drops.
  rain_light: (v, o) => rain(v, o, { hiss: 0.22, highpass: 1400, body: 0.06, drops: 3, dropLevel: 0.05, rate: 70 }),
  rain_heavy: (v, o) => rain(v, o, HEAVY_RAIN),
  storm: (v, o) => {
    rain(v, o, { ...HEAVY_RAIN, hiss: 0.45, body: 0.25 });
    wind(v, o, { level: 0.25, lo: 250, hi: 700, q: 1.2, gustSec: 4 });
  },
  wind: (v, o) => wind(v, o, { level: 0.6, lo: 280, hi: 900, q: 1.4, whistle: 0.04, gustSec: 4 }),
  blizzard: (v, o) => {
    wind(v, o, { level: 0.75, lo: 400, hi: 1300, q: 1.1, whistle: 0.09, gustSec: 2.5 });
    const h = noise('white');
    const g = gain(0.05);
    h.connect(filter('highpass', 5000)).connect(g).connect(o);
    v.sources.push(h);
    wander(g.gain, 0.02, 0.08, 1, 3, v);
  },
  sandstorm: (v, o) => {
    wind(v, o, { level: 0.7, lo: 200, hi: 600, q: 0.9, gustSec: 3 });
    every(8, 30, () => tick(o, 0.05, 3000 + Math.random() * 5000, 0.004), v);
  },
  ash: (v, o) => {
    wind(v, o, { level: 0.25, lo: 180, hi: 420, q: 1.3, gustSec: 6 });
    every(60, 400, () => tick(o, 0.12, 1500 + Math.random() * 3000, 0.01), v);
    every(900, 3000, () => {
      for (let i = 0; i < 4; i++) v.timers.push(setTimeout(() => tick(o, 0.18, 2500, 0.008), i * 25));
    }, v);
  },
  snow: (v, o) => wind(v, o, { level: 0.18, lo: 200, hi: 450, q: 1.5, gustSec: 7 }),
  fog: (v, o) => {
    const n = noise('brown');
    const g = gain(0.2);
    n.connect(filter('lowpass', 260)).connect(g).connect(o);
    v.sources.push(n);
    wander(g.gain, 0.08, 0.22, 4, 9, v);
  },
};

export function hasWeatherSound(type: WeatherType): boolean {
  return !!BUILDERS[type];
}

export interface WeatherLoop {
  setVolume(volume: number): void;
  stop(): void;
}

/** Starts the loop of a weather type at `volume` (0..1, already curved). Fades in. */
export function startWeatherLoop(type: WeatherType, volume: number): WeatherLoop | null {
  const build = BUILDERS[type];
  if (!build) return null;
  const c = audioContext();
  const out = c.createGain();
  out.gain.value = 0;
  out.connect(c.destination);
  const voice: SynthVoice = { stopped: false, timers: [], sources: [] };
  build(voice, out);
  out.gain.setTargetAtTime(volume, c.currentTime, 0.4);
  return {
    setVolume(v) { out.gain.setTargetAtTime(v, c.currentTime, 0.15); },
    stop() {
      if (voice.stopped) return;
      voice.stopped = true;
      voice.timers.forEach(clearTimeout);
      out.gain.setTargetAtTime(0, c.currentTime, 0.3);
      setTimeout(() => {
        voice.sources.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
        out.disconnect();
      }, 1500);
    },
  };
}
