/**
 * Web Audio engine of the ambiances: generative harp (Karplus-Strong) + soft pad
 * + sparse scene sounds, and the interface sounds. Everything is synthesised:
 * no audio file. Rules: documents/design/direction-le-seuil.md § 5 (no continuous
 * noise bed, no hover sound, never without a user gesture).
 *
 * Three buses: music (harp + pad), ambient (scene sounds), sfx (interface).
 * A shared convolution reverb sits behind all of them.
 */
import { MOODS, MOTIF, type Mood, type MoodKey } from './moods';

export type SfxName = 'tick' | 'page' | 'whoosh' | 'dice' | 'gong';

type NoiseKind = 'white' | 'pink' | 'brown';

interface Playing {
  key: MoodKey;
  stop: () => void;
}

const HARP_SECONDS = 3.5;
/** Fixed trim per bus: the player's volumes default to 100 %, the mockup's mix sat around half. */
const TRIM = { music: 0.5, ambient: 0.5, sfx: 0.55 } as const;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private ambientBus!: GainNode;
  private sfxBus!: GainNode;
  private noise = {} as Record<NoiseKind, AudioBuffer>;
  private harpCache = new Map<number, AudioBuffer>();
  private playing: Playing | null = null;
  private levels: Record<'music' | 'ambient' | 'sfx', number> = { music: TRIM.music, ambient: TRIM.ambient, sfx: TRIM.sfx };

  get started(): boolean {
    return this.ctx !== null;
  }

  /** Creates the audio context. Must run inside a user gesture (click, key). */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = this.gain(0);
    this.master.connect(ctx.destination);
    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(3.4, 2.6);
    const wet = this.gain(0.32);
    reverb.connect(wet).connect(this.master);
    this.musicBus = this.gain(this.levels.music);
    this.ambientBus = this.gain(this.levels.ambient);
    this.sfxBus = this.gain(this.levels.sfx);
    for (const bus of [this.musicBus, this.ambientBus, this.sfxBus]) {
      bus.connect(this.master);
      bus.connect(reverb);
    }
    for (const kind of ['white', 'pink', 'brown'] as const) this.noise[kind] = this.noiseBuffer(kind);
  }

  /** Fades the whole output in or out (mute, hidden tab). */
  setAudible(on: boolean): void {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 0.3 : 0.25);
  }

  /** Bus levels, already mapped to gain (0..1). */
  setLevel(bus: 'music' | 'ambient' | 'sfx', value: number): void {
    this.levels[bus] = value * TRIM[bus];
    if (!this.ctx) return;
    const node = bus === 'music' ? this.musicBus : bus === 'ambient' ? this.ambientBus : this.sfxBus;
    node.gain.setTargetAtTime(this.levels[bus], this.ctx.currentTime, 0.1);
  }

  /** Cross-fades to the ambiance of this mood; null fades out. */
  playMood(key: MoodKey | null): void {
    if (!this.ctx) return;
    if (this.playing?.key === key) return;
    this.playing?.stop();
    this.playing = key ? { key, stop: this.ambiance(MOODS[key]) } : null;
  }

  play(name: SfxName): void {
    if (!this.ctx) return;
    this.sfx[name]();
  }

  // ---------------------------------------------------------------- building blocks

  private get now(): number {
    return this.ctx!.currentTime;
  }

  private gain(v: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = v;
    return g;
  }

  private osc(type: OscillatorType, f: number): OscillatorNode {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.value = f;
    return o;
  }

  private filter(type: BiquadFilterType, f: number, q = 1): BiquadFilterNode {
    const b = this.ctx!.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  private lfo(rate: number, depth: number, target: AudioParam): OscillatorNode {
    const o = this.osc('sine', rate);
    o.connect(this.gain(depth)).connect(target);
    o.start();
    return o;
  }

  private envelope(g: GainNode, peak: number, attack: number, decay: number, t = this.now): void {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private impulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  private noiseBuffer(kind: NoiseKind): AudioBuffer {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w;
      else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    }
    return b;
  }

  /** Short burst of a noise buffer. */
  private burst(kind: NoiseKind, dest: AudioNode, offset: number, duration: number, t = this.now): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise[kind];
    s.connect(dest);
    s.start(t, offset, duration);
    return s;
  }

  // ---------------------------------------------------------------- harp

  /** One plucked string, computed once per note (Karplus-Strong), then replayed. */
  private harpBuffer(f: number): AudioBuffer {
    const key = Math.round(f * 10);
    const cached = this.harpCache.get(key);
    if (cached) return cached;
    const ctx = this.ctx!;
    const sr = ctx.sampleRate, len = Math.floor(sr * HARP_SECONDS), n = Math.max(2, Math.round(sr / f));
    const b = ctx.createBuffer(1, len, sr);
    const y = b.getChannelData(0);
    // Excitation: softened noise = a finger, not a pick.
    let prev = 0;
    for (let i = 0; i < n; i++) { prev = prev * 0.55 + (Math.random() * 2 - 1) * 0.45; y[i] = prev; }
    // String: each period is the average of the previous one, slightly damped.
    for (let i = n; i < len; i++) y[i] = 0.9972 * 0.5 * (y[i - n]! + y[i - n - 1 >= 0 ? i - n - 1 : i - n]!);
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(y[i]!));
    const fade = Math.floor(sr * 0.3);
    for (let i = 0; i < len; i++) y[i] = (y[i]! / (peak || 1)) * 0.8 * (i > len - fade ? (len - i) / fade : 1);
    this.harpCache.set(key, b);
    return b;
  }

  private pluck(f: number, t: number, velocity: number, dest: AudioNode, pan = 0): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.harpBuffer(f);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    s.connect(this.filter('lowpass', 2200 + velocity * 3000)).connect(this.gain(velocity)).connect(p).connect(dest);
    s.start(t);
    s.stop(t + HARP_SECONDS);
  }

  private bell(f: number, peak: number, dest: AudioNode): void {
    for (const [m, a] of [[1, 1], [2, 0.5], [2.76, 0.35], [5.4, 0.18], [8.93, 0.08]] as const) {
      const o = this.osc('sine', f * m), g = this.gain(0);
      o.connect(g).connect(dest);
      this.envelope(g, peak * a, 0.005, 2.6 / Math.sqrt(m));
      o.start();
      o.stop(this.now + 4);
    }
  }

  private chirp(dest: AudioNode): void {
    const count = 2 + Math.floor(Math.random() * 4), base = 2400 + Math.random() * 1400;
    let t = this.now;
    for (let i = 0; i < count; i++) {
      const o = this.osc('sine', base), g = this.gain(0);
      o.connect(g).connect(dest);
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t + 0.05);
      o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.09);
      this.envelope(g, 0.05, 0.005, 0.09, t);
      o.start(t);
      o.stop(t + 0.15);
      t += 0.11 + Math.random() * 0.06;
    }
  }

  // ---------------------------------------------------------------- ambiance

  /** Starts an ambiance; returns its stop (2 s fade). */
  private ambiance(mood: Mood): () => void {
    const music = this.gain(0), ambient = this.gain(0);
    music.connect(this.musicBus);
    ambient.connect(this.ambientBus);
    const nodes: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];
    let alive = true;
    const keep = <T extends AudioScheduledSourceNode>(n: T): T => { nodes.push(n); return n; };
    const every = (min: number, max: number, fn: () => void) => {
      const go = () => {
        if (!alive) return;
        fn();
        timers.push(window.setTimeout(go, min + Math.random() * (max - min)));
      };
      timers.push(window.setTimeout(go, min + Math.random() * (max - min)));
    };
    const semi = (root: number, n: number) => root * Math.pow(2, n / 12);
    const degree = (k: number) => {
      const l = mood.scale.length, o = Math.floor(k / l);
      return semi(mood.root, mood.scale[((k % l) + l) % l]! + 12 * o);
    };

    // 1. Pad: three muffled voices, a chord that changes slowly (glide), low in the mix.
    const padFilter = this.filter('lowpass', 650, 0.4);
    padFilter.connect(music);
    const first = mood.chords[0]!;
    const pad = first.map((n) => {
      const o = keep(this.osc('triangle', semi(mood.root / 2, n))), g = this.gain(0.016);
      o.connect(g).connect(padFilter);
      o.start();
      keep(this.lfo(0.07 + Math.random() * 0.05, 0.006, g.gain));
      return o;
    });
    let chord = 0;
    every(9000, 14000, () => {
      chord = (chord + 1) % mood.chords.length;
      mood.chords[chord]!.forEach((n, i) => pad[i]?.frequency.setTargetAtTime(semi(mood.root / 2, n), this.now, 1.6));
    });

    // 2. Generative harp: the motif first, then random phrases (neighbour degrees) with rests.
    let t = this.now + 0.4, k = 7, phrase = 0, motif = 0;
    const schedule = () => {
      if (!alive) return;
      while (t < this.now + 0.5) {
        if (motif < MOTIF.length) {
          const [deg, dur] = MOTIF[motif++]!;
          this.pluck(degree(7 + deg), t, 0.42, music, -0.2 + motif * 0.1);
          if (motif === 1) this.pluck(degree(0), t, 0.3, music);
          t += dur * mood.step;
          if (motif === MOTIF.length) t += 2.5;
          continue;
        }
        if (phrase <= 0) {
          phrase = 4 + Math.floor(Math.random() * 6);
          this.pluck(degree(Math.random() < 0.5 ? 0 : -mood.scale.length), t, 0.28, music);
          t += mood.step;
          continue;
        }
        if (Math.random() < 0.78) {
          const r = Math.random(), move = r < 0.35 ? 1 : r < 0.7 ? -1 : r < 0.85 ? 2 : -2;
          k = Math.min(13, Math.max(3, k + move));
          const velocity = 0.22 + Math.random() * 0.22, human = (Math.random() - 0.5) * 0.03;
          this.pluck(degree(k), t + human, velocity, music, (Math.random() - 0.5) * 0.7);
          if (Math.random() < 0.12) this.pluck(degree(k - 2), t + human + 0.02, velocity * 0.6, music);
        }
        t += mood.step * (Math.random() < 0.2 ? 2 : 1);
        if (--phrase <= 0) t += 2 + Math.random() * 3.5;
      }
      timers.push(window.setTimeout(schedule, 120));
    };
    schedule();

    // 3. Scene sounds, sparse and quiet (never a continuous noise).
    for (const spot of mood.spots) {
      if (spot === 'embers') {
        every(250, 1400, () => {
          if (Math.random() >= 0.5) return;
          const hp = this.filter('highpass', 1800 + Math.random() * 2500), g = this.gain(0);
          hp.connect(g).connect(ambient);
          this.envelope(g, 0.05 + Math.random() * 0.09, 0.002, 0.02 + Math.random() * 0.04);
          this.burst('white', hp, Math.random() * 2, 0.1);
        });
      } else if (spot === 'waves') {
        every(6000, 12000, () => {
          const lp = this.filter('lowpass', 250), g = this.gain(0);
          lp.connect(g).connect(ambient);
          const t0 = this.now, up = 1.4 + Math.random() * 0.8, down = 2.8 + Math.random() * 1.5, peak = 0.06 + Math.random() * 0.05;
          lp.frequency.setValueAtTime(250, t0);
          lp.frequency.exponentialRampToValueAtTime(900, t0 + up);
          lp.frequency.exponentialRampToValueAtTime(300, t0 + up + down);
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(peak, t0 + up);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + up + down);
          this.burst('pink', lp, Math.random() * 2, up + down + 0.1, t0);
        });
      } else if (spot === 'chimes') {
        every(6000, 11000, () => this.bell([523.3, 587.3, 659.3, 740, 830.6][Math.floor(Math.random() * 5)]!, 0.045, ambient));
      } else if (spot === 'birds') {
        every(4000, 9000, () => this.chirp(ambient));
      } else if (spot === 'drips') {
        // A drop falling in a cave: a short sine that drops in pitch, the reverb does the rest.
        every(1800, 5500, () => {
          const t0 = this.now, f = 900 + Math.random() * 700;
          const o = this.osc('sine', f), g = this.gain(0);
          o.connect(g).connect(ambient);
          o.frequency.setValueAtTime(f, t0);
          o.frequency.exponentialRampToValueAtTime(f * 0.45, t0 + 0.08);
          this.envelope(g, 0.05 + Math.random() * 0.03, 0.002, 0.09, t0);
          o.start(t0);
          o.stop(t0 + 0.15);
        });
      } else if (spot === 'creak') {
        // Distant metal groan: a low sawtooth through a narrow band, sliding and trembling.
        every(8000, 15000, () => {
          const t0 = this.now, f = 70 + Math.random() * 30, dur = 1 + Math.random() * 0.6;
          const o = this.osc('sawtooth', f), bp = this.filter('bandpass', 420, 6), g = this.gain(0);
          o.connect(bp).connect(g).connect(ambient);
          o.frequency.setValueAtTime(f, t0);
          o.frequency.linearRampToValueAtTime(f * 1.6, t0 + dur);
          const trem = this.lfo(9, 0.012, g.gain);
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(0.03, t0 + 0.2);
          g.gain.linearRampToValueAtTime(0, t0 + dur);
          o.start(t0);
          o.stop(t0 + dur + 0.05);
          trem.stop(t0 + dur + 0.05);
        });
      } else {
        // Bells: a far-off belfry, low and rare.
        every(14000, 24000, () => this.bell([196, 220, 174.6][Math.floor(Math.random() * 3)]!, 0.05, ambient));
      }
    }

    for (const g of [music, ambient]) {
      g.gain.setValueAtTime(0, this.now);
      g.gain.linearRampToValueAtTime(1, this.now + 2.5);
    }
    return () => {
      alive = false;
      const t1 = this.now;
      for (const g of [music, ambient]) {
        g.gain.cancelScheduledValues(t1);
        g.gain.setValueAtTime(g.gain.value, t1);
        g.gain.linearRampToValueAtTime(0, t1 + 2);
      }
      timers.forEach((id) => window.clearTimeout(id));
      window.setTimeout(() => {
        nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
        music.disconnect();
        ambient.disconnect();
      }, 2300);
    };
  }

  // ---------------------------------------------------------------- interface sounds

  private sfx: Record<SfxName, () => void> = {
    tick: () => {
      const o = this.osc('triangle', 900), g = this.gain(0);
      o.connect(g).connect(this.sfxBus);
      this.envelope(g, 0.08, 0.002, 0.08);
      o.start();
      o.stop(this.now + 0.12);
    },
    page: () => {
      const bp = this.filter('bandpass', 2600, 0.9), g = this.gain(0);
      bp.connect(g).connect(this.sfxBus);
      bp.frequency.setValueAtTime(1800, this.now);
      bp.frequency.linearRampToValueAtTime(3800, this.now + 0.12);
      this.envelope(g, 0.16, 0.01, 0.14);
      this.burst('white', bp, Math.random() * 2, 0.2);
    },
    whoosh: () => {
      const t = this.now;
      const bp = this.filter('bandpass', 300, 1.4), g = this.gain(0);
      bp.connect(g).connect(this.sfxBus);
      bp.frequency.setValueAtTime(260, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
      bp.frequency.exponentialRampToValueAtTime(500, t + 0.8);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      this.burst('pink', bp, Math.random(), 1, t);
      const o = this.osc('sine', 90), og = this.gain(0);
      o.connect(og).connect(this.sfxBus);
      o.frequency.setValueAtTime(90, t + 0.25);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
      this.envelope(og, 0.3, 0.02, 0.8, t + 0.25);
      o.start(t);
      o.stop(t + 1.3);
    },
    dice: () => {
      let t = this.now, gap = 0.04;
      for (let i = 0; i < 9; i++) {
        const bp = this.filter('bandpass', 2200 + Math.random() * 1800, 2), g = this.gain(0);
        bp.connect(g).connect(this.sfxBus);
        this.envelope(g, 0.22 * (1 - i / 12), 0.001, 0.025, t);
        this.burst('white', bp, Math.random() * 2, 0.05, t);
        const o = this.osc('square', 700 + Math.random() * 900), og = this.gain(0);
        o.connect(this.filter('lowpass', 2500)).connect(og).connect(this.sfxBus);
        this.envelope(og, 0.03, 0.001, 0.02, t);
        o.start(t);
        o.stop(t + 0.05);
        t += gap;
        gap *= 1.28;
      }
      window.setTimeout(() => this.bell(659.3, 0.1, this.sfxBus), (t - this.now) * 1000 + 60);
    },
    gong: () => {
      const t = this.now;
      for (const [f, a] of [[98, 0.3], [235.2, 0.14], [382.2, 0.08], [519.4, 0.05], [196.4, 0.1]] as const) {
        const o = this.osc('sine', f), g = this.gain(0);
        o.connect(g).connect(this.sfxBus);
        o.frequency.setValueAtTime(f * 1.01, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 1.5);
        this.envelope(g, a, 0.01, 5.5, t);
        o.start(t);
        o.stop(t + 6);
      }
      const lp = this.filter('lowpass', 900), g = this.gain(0);
      lp.connect(g).connect(this.sfxBus);
      this.envelope(g, 0.25, 0.005, 0.4, t);
      this.burst('brown', lp, 0, 0.6, t);
      window.setTimeout(() => { this.bell(523.3, 0.05, this.sfxBus); this.bell(784, 0.04, this.sfxBus); }, 900);
    },
  };
}
