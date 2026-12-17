/**
 * Light animations, shared by the map (LightLayer) and the preview of the light dialogs.
 *
 * Time based (seconds × speed), never frame based: same pace at 60 or 144 Hz.
 * Flames follow smooth 1D noise (two octaves) instead of sines — research: a flame flickers
 * around 4-6 Hz with a 10-20 % brightness swing; more reads as blinking. Flames also change
 * temperature: whiter when they rise, deeper orange when they drop.
 */

import { hexToHsl } from 'src/utils/color';

export type LightAnimation =
  | 'none' | 'torch' | 'fire' | 'flicker' | 'pulse' | 'breathe' | 'magic' | 'strobe' | 'emergency'
  | 'waves' | 'chroma' | 'ghost';

export const LIGHT_ANIMATIONS: LightAnimation[] = [
  'none', 'torch', 'fire', 'flicker', 'pulse', 'breathe', 'magic', 'strobe', 'emergency', 'waves', 'chroma', 'ghost',
];

/**
 * One-click settings of each animation (light dialog, character light tab): colour, speed, strength.
 * Range and intensity are never touched (they depend on the room). Flame colours from blackbody
 * values: candle ≈ 1900 K = #ff9329 / #ff8400, a match ≈ 1700 K = #ff7700. `none` keeps the colour.
 */
export interface LightPreset { color: string | null; speed: number; strength: number }

export const LIGHT_PRESETS: Record<LightAnimation, LightPreset> = {
  none: { color: null, speed: 0.5, strength: 0.5 },
  torch: { color: '#ff9329', speed: 0.5, strength: 0.5 },
  fire: { color: '#ff7a1f', speed: 0.6, strength: 0.6 },
  flicker: { color: '#ffb45e', speed: 0.45, strength: 0.4 },
  pulse: { color: '#ffd27a', speed: 0.4, strength: 0.5 },
  breathe: { color: '#9fc4ff', speed: 0.3, strength: 0.45 },
  magic: { color: '#8f7dff', speed: 0.5, strength: 0.6 },
  strobe: { color: '#dfe8ff', speed: 0.5, strength: 0.7 },
  emergency: { color: '#ff3b30', speed: 0.5, strength: 0.5 },
  waves: { color: '#5fd3ff', speed: 0.4, strength: 0.5 },
  chroma: { color: '#ffffff', speed: 0.5, strength: 0.5 },
  ghost: { color: '#7dffc4', speed: 0.35, strength: 0.55 },
};

/**
 * Animation that most likely suits a light of this colour (lights placed before animations existed):
 * near white = none (lamp, daylight), red = fire, orange = torch, yellow = candle, green = ghost,
 * blue / violet = magic.
 */
export function guessAnimation(hex: string): LightAnimation {
  const { h, s, l } = hexToHsl(hex);
  if (s < 0.2 || l > 0.92) return 'none';
  if (h < 18 || h >= 340) return 'fire';
  if (h < 42) return 'torch';
  if (h < 70) return 'flicker';
  if (h < 170) return 'ghost';
  return 'magic';
}

/** Waves drawn by `waves` (copies of the halo spreading out). */
export const WAVE_COUNT = 3;

/** What an animation does to a halo this frame. */
export interface LightAnimState {
  alpha: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  /** Offset of the halo centre, as a share of its range (flames dance a little). */
  offsetX: number;
  offsetY: number;
  /** Multiplies the light's colour (0xffffff = unchanged). */
  tint: number;
  /** `waves`: 0..1 progress of each wave (scale grows, alpha fades). */
  waves: number[] | null;
  /** `emergency`: angle of the rotating beam (radians); the halo itself stays dim. */
  beam: number | null;
}

export function freshState(): LightAnimState {
  return { alpha: 1, scaleX: 1, scaleY: 1, rotation: 0, offsetX: 0, offsetY: 0, tint: 0xffffff, waves: null, beam: null };
}

/** Speed setting (0..1, 0.5 = normal) → time multiplier (0 = paused, 2 = twice as fast). */
export const speedFactor = (speed: number | null | undefined) => Math.max(0, Math.min(1, speed ?? 0.5)) * 2;
/** Strength setting (0..1, 0.5 = normal) → amplitude multiplier (0 = still, 2 = twice as strong). */
export const strengthFactor = (s: number | null | undefined) => Math.max(0, Math.min(1, s ?? 0.5)) * 2;

// ── Smooth 1D value noise ────────────────────────────────────────────────────

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth noise in [-1, 1]. */
function noise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash(i + seed * 57.3);
  const b = hash(i + 1 + seed * 57.3);
  return (a + (b - a) * u) * 2 - 1;
}

/** Two octaves: slow swell + fast jitter, in [-1, 1]. */
function fbm(x: number, seed: number): number {
  return noise(x, seed) * 0.7 + noise(x * 2.3 + 17, seed) * 0.3;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function rgb(r: number, g: number, b: number): number {
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/** White at `w` = 0, warm orange at `w` = 1 (a flame dropping). */
function warmTint(w: number): number {
  const k = clamp01(w);
  return rgb(255, 255 - 62 * k, 255 - 125 * k);
}

function hsv(h: number, s: number, v: number): number {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6]!;
  return rgb(r! * 255, g! * 255, b! * 255);
}

/**
 * Fills `out` for animation `kind` at time `t` (seconds, already × speed), `seed` (per light,
 * so two torches never flicker together) and amplitude `a` (strength factor, 1 = normal).
 * Returns false for `none` (nothing to animate).
 */
export function animateLight(kind: string, t: number, seed: number, a: number, out: LightAnimState): boolean {
  out.alpha = 1; out.scaleX = 1; out.scaleY = 1; out.rotation = 0;
  out.offsetX = 0; out.offsetY = 0; out.tint = 0xffffff; out.waves = null; out.beam = null;
  switch (kind) {
    case 'torch': {
      // ~5 Hz flicker, 10-20 % swing, slight warmth when it drops.
      const n = fbm(t * 5, seed);
      out.alpha = 0.9 + n * 0.1 * a;
      const s = 1 + fbm(t * 3.1 + 40, seed) * 0.025 * a;
      out.scaleX = s; out.scaleY = s;
      out.tint = warmTint((0.5 - n * 0.5) * 0.55 * a);
      return true;
    }
    case 'fire': {
      // Livelier: bigger swing, the flame dances (offset) and leans (scale, rotation).
      const n = fbm(t * 4.5, seed);
      const n2 = fbm(t * 2.2 + 9, seed);
      out.alpha = 0.8 + n * 0.17 * a;
      out.scaleX = 1 + fbm(t * 3.3 + 21, seed) * 0.06 * a;
      out.scaleY = 1 + n * 0.08 * a;
      out.rotation = n2 * 0.05 * a;
      out.offsetX = n2 * 0.025 * a;
      out.offsetY = fbm(t * 2.9 + 33, seed) * 0.025 * a;
      out.tint = warmTint((0.5 - n * 0.5) * 0.85 * a);
      return true;
    }
    case 'flicker': {
      // Candle: calm, now and then a draught makes it sputter.
      const gust = clamp01((noise(t * 0.35, seed + 5) - 0.35) / 0.65);
      const n = fbm(t * (3 + gust * 6), seed);
      out.alpha = 0.93 + n * (0.04 + gust * 0.14) * a;
      const s = 1 + n * (0.01 + gust * 0.03) * a;
      out.scaleX = s; out.scaleY = s;
      out.offsetX = fbm(t * 1.7 + 50, seed) * gust * 0.02 * a;
      out.tint = warmTint((0.5 - n * 0.5) * (0.3 + gust * 0.4) * a);
      return true;
    }
    case 'pulse': {
      // Smooth swell every ~2.5 s.
      const v = (1 - Math.cos((t / 2.5) * Math.PI * 2)) / 2;
      out.alpha = 1 - (1 - v) * 0.3 * a;
      const s = 1 + v * 0.12 * a;
      out.scaleX = s; out.scaleY = s;
      return true;
    }
    case 'breathe': {
      // Slow rise and fall (~5 s), eased at both ends.
      const v = (1 - Math.cos((t / 5) * Math.PI * 2)) / 2;
      out.alpha = 1 - (1 - v) * 0.5 * a;
      return true;
    }
    case 'magic': {
      // Shimmers and turns slowly, with brighter glints (no more per-frame random grain).
      const n = fbm(t * 1.8, seed);
      const glint = Math.pow(clamp01(noise(t * 3.5, seed + 3)), 6);
      out.alpha = 0.86 + n * 0.1 * a + glint * 0.14 * a;
      const s = 1 + fbm(t * 0.9 + 12, seed) * 0.05 * a;
      out.scaleX = s; out.scaleY = s;
      out.rotation = t * 0.25;
      return true;
    }
    case 'strobe': {
      // Short flashes at irregular intervals (0.08-0.45 s).
      const slot = Math.floor(t * 6);
      const on = hash(slot + seed * 13) > 0.45 && (t * 6 - slot) < 0.45;
      out.alpha = on ? 1 : Math.max(0, 1 - 0.9 * Math.min(1, a));
      return true;
    }
    case 'emergency': {
      // Beacon: a dim halo and a bright beam that sweeps round (one turn per second).
      out.alpha = 1 - 0.75 * Math.min(1, a);
      out.beam = t * Math.PI * 2;
      return true;
    }
    case 'waves': {
      // Rings of light leaving the centre (~2 s each), over a softer halo.
      out.alpha = 1 - 0.45 * Math.min(1, a);
      const list: number[] = [];
      for (let i = 0; i < WAVE_COUNT; i++) list.push(((t / 2) + i / WAVE_COUNT) % 1);
      out.waves = list;
      return true;
    }
    case 'chroma': {
      // The colour turns slowly round the wheel (8 s); the strength sets how saturated it is.
      out.tint = hsv((t / 8) % 1, clamp01(0.35 + 0.35 * a), 1);
      out.alpha = 0.95 + fbm(t, seed) * 0.05;
      return true;
    }
    case 'ghost': {
      // Cold light that nearly dies out now and then, then comes back.
      const fade = clamp01((noise(t * 0.3, seed + 7) - 0.2) / 0.6);
      const dip = fade * fade * (3 - 2 * fade);
      out.alpha = (0.75 + fbm(t * 0.7, seed) * 0.15) * (1 - dip * 0.85 * Math.min(1, a));
      const s = 1 + fbm(t * 0.5 + 4, seed) * 0.05 * a;
      out.scaleX = s; out.scaleY = s;
      out.tint = rgb(196, 222, 255);
      return true;
    }
    default:
      return false;
  }
}
