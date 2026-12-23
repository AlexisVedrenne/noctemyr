import { Container, Graphics, Color, RenderTexture, Sprite, type Application } from 'pixi.js';
import type { BLEND_MODES } from 'pixi.js';
import type { VisionShape, LightShape } from 'src/composables/map/useVision';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon } from 'src/pixi/visionRaycasting';

export type ExplorationCircle = {
  cx: number;
  cy: number;
  radius: number;
  startRad: number;
  endRad: number;
  polygon?: { x: number; y: number }[];
};

export type FogRenderConfig = {
  fogEnabled: boolean;
  fogExplorationEnabled: boolean;
  fogUnexploredOpacity: number;
  fogExploredOpacity: number;
  fogColorHex: string;
};

// Full-map RTs rendered at half linear resolution (VRAM + fill ÷4). The
// display sprite is scaled ×2; linear filtering softens polygon edges, which
// reads as a slight feather on fog boundaries.
const RT_SCALE = 0.5;

// Fill a vision shape: LOS polygon when available (≥ 3 pts), arc fallback.
function fillVisionShape(
  g: Graphics,
  polygon: { x: number; y: number }[] | undefined,
  cx: number, cy: number, radius: number, a0: number, a1: number,
): void {
  if (polygon && polygon.length >= 3) {
    g.moveTo(polygon[0]!.x, polygon[0]!.y);
    for (let i = 1; i < polygon.length; i++) g.lineTo(polygon[i]!.x, polygon[i]!.y);
    g.closePath();
  } else {
    g.moveTo(cx, cy);
    g.arc(cx, cy, radius, a0, a1);
    g.closePath();
  }
  g.fill({ color: 0xffffff });
}

// Fog-of-war via RenderTexture + explicit renderer.render().
//
// Exploration circles are pre-baked incrementally into `explorationMask`
// (white circles on transparent). _render() uses two Sprites from that
// texture (erase + tinted overlay) — O(1) per frame regardless of circle count.
export class FogLayer {
  private app: Application;
  private mapWidth: number;
  private mapHeight: number;

  private renderTexture: RenderTexture | null = null;
  readonly fogSprite: Sprite;

  // Pre-baked mask: white circles on transparent, accumulated incrementally.
  private explorationMask: RenderTexture | null = null;
  private explorationMaskCount = 0;
  // List baked into the mask: another array (selection changed) = full re-bake, never a mix.
  private explorationMaskList: ExplorationCircle[] | null = null;
  // Mask to re-bake once the fog shows again (circles came while it was hidden).
  private explorationMaskStale = false;
  // Wall-clipped polygon of each circle, computed once (walls changed = cache dropped).
  // Re-baking after a selection change only redraws, it no longer raycasts thousands of circles.
  private polygonCache = new WeakMap<ExplorationCircle, { x: number; y: number }[]>();
  // Background warm-up of that cache (bumped = the running one stops).
  private warmGeneration = 0;

  private cachedConfig: FogRenderConfig | null = null;
  private cachedVisionShapes: VisionShape[] = [];
  private cachedLightShapes: LightShape[] = [];

  constructor(app: Application, viewport: Container, mapWidth: number, mapHeight: number) {
    this.app = app;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;

    this.fogSprite = new Sprite();
    this.fogSprite.visible = false;
    this.fogSprite.scale.set(1 / RT_SCALE);
    viewport.addChild(this.fogSprite);

    if (mapWidth > 0 && mapHeight > 0) {
      this._createTexture(mapWidth, mapHeight);
    }
  }

  private _rtSize(v: number): number {
    return Math.max(1, Math.ceil(v * RT_SCALE));
  }

  private _createTexture(w: number, h: number): void {
    this.renderTexture?.destroy(true);
    this.renderTexture = RenderTexture.create({ width: this._rtSize(w), height: this._rtSize(h) });
    this.fogSprite.texture = this.renderTexture;
  }

  private _createExplorationMask(w: number, h: number): void {
    this.explorationMask?.destroy(true);
    this.explorationMask = RenderTexture.create({ width: this._rtSize(w), height: this._rtSize(h) });
    this.explorationMaskCount = 0;
    this.explorationMaskList = null;
  }

  private _polygonOf(c: ExplorationCircle, walls: WallDto[]): { x: number; y: number }[] {
    if (walls.length === 0) return [];
    let poly = this.polygonCache.get(c);
    if (!poly) {
      poly = computeVisionPolygon(c.cx, c.cy, c.radius, c.startRad, c.endRad, walls);
      this.polygonCache.set(c, poly);
    }
    return poly;
  }

  setSize(width: number, height: number): void {
    if (width === this.mapWidth && height === this.mapHeight) return;
    this.mapWidth = width;
    this.mapHeight = height;
    if (width > 0 && height > 0) {
      this._createTexture(width, height);
      this._createExplorationMask(width, height);
      this._render();
    }
  }

  setVisible(visible: boolean): void {
    this.fogSprite.visible = visible;
  }

  // Incrementally bake new circles into the exploration mask texture.
  // Only circles not yet baked (index >= explorationMaskCount) are drawn.
  // Renders without clear=true so previous circles accumulate.
  private _updateExplorationMask(circles: ExplorationCircle[], walls: WallDto[]): void {
    if (!this.explorationMask || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const newCircles = circles.slice(this.explorationMaskCount);
    if (newCircles.length === 0) return;

    const g = new Graphics();
    g.scale.set(RT_SCALE);
    for (const c of newCircles) {
      fillVisionShape(g, this._polygonOf(c, walls), c.cx, c.cy, c.radius, c.startRad, c.endRad);
    }
    // clear: false → accumulate onto existing mask content
    this.app.renderer.render({ container: g, target: this.explorationMask, clear: false });
    g.destroy();
    this.explorationMaskCount = circles.length;
    this.explorationMaskList = circles;
  }

  buildBaseFog(config: FogRenderConfig, explorationHistory: ExplorationCircle[], walls: WallDto[] = []): void {
    this.cachedConfig = config;

    // Hidden (GM without a selected token): nothing to show, bake when it shows again.
    if (!this.fogSprite.visible) {
      this.explorationMaskStale = true;
      return;
    }

    // Full rebuild if the mask doesn't exist yet, the list was reset / shortened, another list is
    // shown (selection changed: appending its tail would mix two characters), or it went stale.
    if (
      !this.explorationMask ||
      this.explorationMaskStale ||
      explorationHistory.length < this.explorationMaskCount ||
      (this.explorationMaskList !== null && this.explorationMaskList !== explorationHistory)
    ) {
      this._createExplorationMask(this.mapWidth, this.mapHeight);
      this.explorationMaskStale = false;
    }

    this._updateExplorationMask(explorationHistory, walls);
    this._render();
  }

  updateCurrentVision(visionShapes: VisionShape[], lightShapes: LightShape[]): void {
    this.cachedVisionShapes = visionShapes;
    this.cachedLightShapes = lightShapes;
    this._render();
  }

  private _render(): void {
    const config = this.cachedConfig;
    if (!config || !this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const fogColor = new Color(config.fogColorHex).toNumber();
    const w = this.mapWidth;
    const h = this.mapHeight;

    // Scene drawn in map coordinates, scaled down into the half-res RT.
    const scene = new Container();
    scene.scale.set(RT_SCALE);

    // 1. Base fog — full map at unexplored opacity
    const baseFog = new Graphics();
    baseFog.rect(0, 0, w, h);
    baseFog.fill({ color: fogColor, alpha: config.fogUnexploredOpacity });
    scene.addChild(baseFog);

    if (config.fogExplorationEnabled && this.explorationMask && this.explorationMaskCount > 0) {
      // 2. Erase explored areas — pre-baked mask Sprite, single draw call
      const eraseSprite = new Sprite(this.explorationMask);
      eraseSprite.blendMode = 'erase' as BLEND_MODES;
      eraseSprite.scale.set(1 / RT_SCALE);
      scene.addChild(eraseSprite);

      // 3. Re-draw explored areas at lighter opacity using the same mask
      const overlaySprite = new Sprite(this.explorationMask);
      overlaySprite.tint = fogColor;
      overlaySprite.alpha = config.fogExploredOpacity;
      overlaySprite.scale.set(1 / RT_SCALE);
      scene.addChild(overlaySprite);
    }

    // 4. Erase current vision — vision shapes only; light shapes never erase current fog
    if (this.cachedVisionShapes.length > 0) {
      const eraseVision = new Graphics();
      for (const shape of this.cachedVisionShapes) {
        fillVisionShape(eraseVision, shape.polygon, shape.cx, shape.cy, shape.radius, shape.startRad, shape.endRad);
      }
      eraseVision.blendMode = 'erase' as BLEND_MODES;
      scene.addChild(eraseVision);
    }

    this.app.renderer.render({ container: scene, target: this.renderTexture, clear: true });
    scene.destroy({ children: true });
  }

  // Force full re-bake of exploration mask on next buildBaseFog (e.g. walls changed).
  /**
   * Computes the circles' polygons in the background, ~8 ms at a time, so the first selection of a
   * character after loading only redraws (a long session = thousands of circles, ~1 s of raycasting).
   */
  warmPolygons(circles: ExplorationCircle[], walls: WallDto[]): void {
    const generation = ++this.warmGeneration;
    if (walls.length === 0 || circles.length === 0) return;
    let i = 0;
    const slice = () => {
      if (generation !== this.warmGeneration) return;
      const end = performance.now() + 8;
      while (i < circles.length && performance.now() < end) this._polygonOf(circles[i++]!, walls);
      if (i < circles.length) setTimeout(slice, 16);
    };
    setTimeout(slice, 300);
  }

  invalidateExplorationMask(): void {
    this.warmGeneration++;
    this.polygonCache = new WeakMap();
    this._createExplorationMask(this.mapWidth, this.mapHeight);
  }

  resetCaches(): void {
    this.cachedVisionShapes = [];
    this.cachedLightShapes = [];
    this.explorationMask?.destroy(true);
    this.explorationMask = null;
    this.explorationMaskCount = 0;
    this.explorationMaskList = null;
    this.warmGeneration++;
    this.polygonCache = new WeakMap();
    this._render();
  }

  destroy(): void {
    this.fogSprite.destroy();
    this.renderTexture?.destroy(true);
    this.explorationMask?.destroy(true);
  }
}
