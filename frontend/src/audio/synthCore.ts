/**
 * Shared Web Audio pieces for the sounds generated in the browser (weather loops,
 * magic door). No recorded file: everything is noise, filters and envelopes.
 *
 * One AudioContext per page, created on first use. Browsers keep it suspended until
 * the first gesture: it is resumed on the next pointer / key press, so a sound
 * started before (weather on page load) is heard as soon as the user interacts.
 */

let ctx: AudioContext | null = null;
let reverbImpulse: AudioBuffer | null = null;
let unlockBound = false;
const noiseCache = new Map<NoiseKind, AudioBuffer>();

export type NoiseKind = 'white' | 'pink' | 'brown';

export function audioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    reverbImpulse = impulse(ctx, 3.2, 2.4);
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
    if (!unlockBound) {
      unlockBound = true;
      const unlock = () => {
        void ctx?.resume().catch(() => {});
        if (ctx?.state === 'running') {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('keydown', unlock, true);
          unlockBound = false;
        }
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }
  }
  return ctx;
}

/** A reverb feeding `output` (own convolver, shared impulse): connect sounds to the returned node. */
export function reverb(output: AudioNode, level = 0.55): ConvolverNode {
  const c = audioContext();
  const conv = c.createConvolver();
  conv.buffer = reverbImpulse;
  const wet = c.createGain();
  wet.gain.value = level;
  conv.connect(wet).connect(output);
  return conv;
}

function impulse(c: BaseAudioContext, sec: number, decay: number): AudioBuffer {
  const len = Math.floor(c.sampleRate * sec);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return b;
}

/** 4 s of stereo noise, drawn once per kind (pink: Paul Kellet filter, brown: leaky integrator). */
export function noiseBuffer(kind: NoiseKind): AudioBuffer {
  const cached = noiseCache.get(kind);
  if (cached) return cached;
  const c = audioContext();
  const len = c.sampleRate * 4;
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
  }
  noiseCache.set(kind, b);
  return b;
}

/** Looping noise source, started at a random point (two loops never line up). */
export function noise(kind: NoiseKind): AudioBufferSourceNode {
  const c = audioContext();
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(kind);
  s.loop = true;
  s.start(0, Math.random() * 3);
  return s;
}

export function filter(type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const f = audioContext().createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}

export function gain(value: number): GainNode {
  const g = audioContext().createGain();
  g.gain.value = value;
  return g;
}

/** Lifetime of a generated loop: its timers and sources, stopped together. */
export interface SynthVoice {
  stopped: boolean;
  timers: ReturnType<typeof setTimeout>[];
  sources: AudioScheduledSourceNode[];
}

/** Slow random wander of a parameter (gusts, swells), until the voice stops. */
export function wander(param: AudioParam, min: number, max: number, minSec: number, maxSec: number, v: SynthVoice): void {
  const c = audioContext();
  param.setValueAtTime(min + Math.random() * (max - min), c.currentTime);
  const step = () => {
    if (v.stopped) return;
    const d = minSec + Math.random() * (maxSec - minSec);
    param.linearRampToValueAtTime(min + Math.random() * (max - min), c.currentTime + d);
    v.timers.push(setTimeout(step, d * 1000));
  };
  step();
}

/** Calls fn at random intervals, until the voice stops. */
export function every(minMs: number, maxMs: number, fn: () => void, v: SynthVoice): void {
  const go = () => {
    if (v.stopped) return;
    fn();
    v.timers.push(setTimeout(go, minMs + Math.random() * (maxMs - minMs)));
  };
  v.timers.push(setTimeout(go, minMs * Math.random()));
}

/** Short noisy tick (ember crackle, sand grain), randomly panned. */
export function tick(dest: AudioNode, level: number, frequency: number, duration = 0.012): void {
  const c = audioContext();
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noiseBuffer('white');
  const bp = filter('bandpass', frequency, 2 + Math.random() * 4);
  const g = c.createGain();
  const p = c.createStereoPanner();
  p.pan.value = Math.random() * 2 - 1;
  g.gain.setValueAtTime(level * (0.4 + Math.random() * 0.6), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration * (0.5 + Math.random()));
  s.connect(bp).connect(g).connect(p).connect(dest);
  s.start(t, Math.random() * 3);
  s.stop(t + duration * 2 + 0.02);
}
