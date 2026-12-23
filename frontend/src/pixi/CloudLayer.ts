import { Container, TilingSprite, type Texture, type Ticker } from 'pixi.js';
import { noiseTexture } from './weather/weatherTextures';
import { setInverseMask } from './inverseMask';

/**
 * Cloud shadows drifting across the map (map space: they follow pan and zoom).
 *
 * Two tileable fBm noise sheets scrolled at different scales, speeds and slightly different
 * headings: where they overlap the shapes keep changing as they travel (a cheap take on domain
 * warping), so the shadows never look like one stamp sliding by. Dark blue-grey (shade is lit
 * by the sky), above the tokens and below the night darkness. Settings change with a cross-fade.
 */

const TEX_SIZE = 512;
/** Size of the coarse noise blob in the texture (TEX_SIZE / first octave period). */
const BLOB_PX = TEX_SIZE / 4;
/** A big cloud shadow ≈ this many grid cells across. */
const CLOUD_CELLS = 14;
/** Speed 1 = this many cells per second (speed 0 = still). */
const MAX_CELLS_PER_S = 1.4;
const FADE_MS = 1500;
const SHADOW_TINT = 0x0b1222;

interface Sheet {
  root: Container;
  big: TilingSprite;
  small: TilingSprite;
  texBig: Texture;
  texSmall: Texture;
  target: number;
}

function hourFactor(timeOfDay: number): number {
  const t = ((timeOfDay % 24) + 24) % 24;
  if (t >= 8 && t <= 17) return 1;
  if (t > 6 && t < 8) return (t - 6) / 2;
  if (t > 17 && t < 20) return 1 - (t - 17) / 3;
  return 0;
}

export class CloudLayer {
  readonly container = new Container();
  private sheets: Sheet[] = [];
  private width = 0;
  private height = 0;
  private gridSize = 64;
  private density = 0;
  private speed = 0.5;
  private angle = 0;
  private dayFactor = 1;
  private tickFn: (t: Ticker) => void;

  constructor(parent: Container, private ticker: Ticker) {
    this.container.label = 'CloudLayer';
    this.container.eventMode = 'none';
    parent.addChild(this.container);
    this.tickFn = (t) => this.tick(t);
    ticker.add(this.tickFn);
  }

  /** Map size and grid (clouds are sized in cells). */
  setSize(width: number, height: number, gridSize: number): void {
    this.width = width;
    this.height = height;
    this.gridSize = gridSize > 0 ? gridSize : 64;
    for (const s of this.sheets) this.layout(s);
  }

  /** 0 = no clouds; speed 0..1; angle in degrees (0 = towards the bottom, like the weather wind). */
  setClouds(density: number, speed: number, angle: number): void {
    const d = Math.max(0, Math.min(1, density));
    this.speed = Math.max(0, Math.min(1, speed));
    this.angle = angle;
    if (Math.abs(d - this.density) < 0.001) return;
    this.density = d;
    // Shapes depend on the density (coverage): new sheet, cross-faded with the old one.
    for (const s of this.sheets) s.target = 0;
    if (d > 0) this.sheets.push(this.makeSheet(d, this.sheets.length === 0));
  }

  /** Day / night: 1 = full shadows, 0 = none (night). `null` = no day / night cycle → always shown. */
  setTimeOfDay(timeOfDay: number | null): void {
    this.dayFactor = timeOfDay == null ? 1 : hourFactor(timeOfDay);
    this.container.alpha = this.dayFactor;
    this.container.visible = this.dayFactor > 0.001 && this.sheets.length > 0;
  }

  /** Roofs: inverse mask (no cloud shadow under a roof). */
  setRoofMask(mask: Container | null): void {
    setInverseMask(this.container, mask);
  }

  private makeSheet(density: number, instant: boolean): Sheet {
    // Coverage: lower threshold = more of the sky is cloud. Capped near half the map at full
    // density: a sky fully covered would be a flat dim, with no cloud to see. Narrow edge band:
    // crisp shapes stay readable on busy, lit textures (a blurry shade vanishes there).
    const lo = 0.62 - 0.16 * density;
    const texBig = noiseTexture(TEX_SIZE, lo, lo + 0.08);
    const texSmall = noiseTexture(TEX_SIZE, lo + 0.04, lo + 0.14);
    const root = new Container();
    const big = new TilingSprite({ texture: texBig, width: 1, height: 1 });
    const small = new TilingSprite({ texture: texSmall, width: 1, height: 1 });
    big.tint = SHADOW_TINT;
    small.tint = SHADOW_TINT;
    big.alpha = 0.3 + 0.25 * density;
    small.alpha = 0.06 + 0.06 * density;
    // Random start so two levels never look the same.
    big.tilePosition.set(Math.random() * TEX_SIZE * 4, Math.random() * TEX_SIZE * 4);
    small.tilePosition.set(Math.random() * TEX_SIZE * 4, Math.random() * TEX_SIZE * 4);
    root.addChild(big, small);
    root.alpha = instant ? 1 : 0;
    this.container.addChild(root);
    const sheet: Sheet = { root, big, small, texBig, texSmall, target: 1 };
    this.layout(sheet);
    this.container.visible = this.dayFactor > 0.001;
    return sheet;
  }

  private layout(s: Sheet): void {
    const scale = (CLOUD_CELLS * this.gridSize) / BLOB_PX;
    for (const ts of [s.big, s.small]) {
      ts.width = this.width;
      ts.height = this.height;
    }
    s.big.tileScale.set(scale);
    s.small.tileScale.set(scale * 0.55);
  }

  private tick(t: Ticker): void {
    if (!this.sheets.length) return;
    const dt = Math.min(t.deltaMS, 100);
    const rad = (this.angle * Math.PI) / 180;
    const px = this.speed * MAX_CELLS_PER_S * this.gridSize * (dt / 1000);
    const dx = Math.sin(rad) * px;
    const dy = Math.cos(rad) * px;
    // Small sheet: a bit slower, heading 25° off → the shapes evolve while they travel.
    const rad2 = rad + 0.44;
    const px2 = px * 0.7;
    const step = dt / FADE_MS;
    for (let i = this.sheets.length - 1; i >= 0; i--) {
      const s = this.sheets[i]!;
      s.big.tilePosition.x += dx;
      s.big.tilePosition.y += dy;
      s.small.tilePosition.x += Math.sin(rad2) * px2;
      s.small.tilePosition.y += Math.cos(rad2) * px2;
      if (s.root.alpha < s.target) s.root.alpha = Math.min(s.target, s.root.alpha + step);
      else if (s.root.alpha > s.target) s.root.alpha = Math.max(s.target, s.root.alpha - step);
      if (s.target === 0 && s.root.alpha <= 0) this.dropSheet(i);
    }
    if (!this.sheets.length) this.container.visible = false;
  }

  private dropSheet(i: number): void {
    const [s] = this.sheets.splice(i, 1);
    if (!s) return;
    s.root.destroy({ children: true });
    s.texBig.destroy(true);
    s.texSmall.destroy(true);
  }

  destroy(): void {
    this.ticker.remove(this.tickFn);
    while (this.sheets.length) this.dropSheet(0);
    this.container.destroy({ children: true });
  }
}
