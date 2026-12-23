import type { Particle, ParticleContainer, Texture, TilingSprite } from 'pixi.js';

/** What a scene needs from its layer: the screen size and the shared textures. */
export interface SceneEnv {
  W: number;
  H: number;
  tex: (key: string, make: () => Texture) => Texture;
  thunder: (delayMs: number) => void;
}

/** One moving particle: drift along the wind, sway across it, spin, flicker. */
export interface Mover {
  p: Particle;
  vx: number;
  vy: number;
  /** Sideways sway (px per frame at 60 fps), across the wind. */
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spin: number;
  /** 0 = steady alpha; up to 1 = pulses (embers). */
  flicker: number;
  baseAlpha: number;
}

/** A set of particles sharing one texture (one draw call). */
export interface MoverSet {
  pc: ParticleContainer;
  movers: Mover[];
  /** How much the gusts speed this set up (0 = not at all). */
  gusty: number;
  flickers: boolean;
}

/** Spawn values for one particle; `z` = depth (0 far, 1 near): size, alpha, speed scale with it. */
export interface Spawn {
  vx: number;
  vy: number;
  alpha: number;
  scaleX: number;
  scaleY: number;
  rotation?: number;
  tint?: number;
  swayAmp?: number;
  swayFreq?: number;
  spin?: number;
  flicker?: number;
}

/** A tiling sheet scrolled along the wind (rain curtains, fog banks, dust, whiteout). */
export interface Sheet {
  sprite: TilingSprite;
  /** Scroll speed in the sheet's own frame (px per frame at 60 fps). */
  sx: number;
  sy: number;
  baseAlpha: number;
  /** Alpha swings with the gusts (0 = steady). */
  gustAlpha: number;
  /** Slow breathing of the alpha (fog). */
  breathe: number;
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
