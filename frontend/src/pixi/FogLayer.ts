import { Container, Graphics, Color, RenderTexture, Sprite, type Application } from 'pixi.js';
import type { BLEND_MODES } from 'pixi.js';
import type { VisionShape, LightShape } from 'src/composables/useVision';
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

  private cachedConfig: FogRenderConfig | null = null;
  private cachedVisionShapes: VisionShape[] = [];
  private cachedLightShapes: LightShape[] = [];

  constructor(app: Application, viewport: Container, mapWidth: number, mapHeight: number) {
    this.app = app;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;

    this.fogSprite = new Sprite();
    this.fogSprite.visible = false;
    viewport.addChild(this.fogSprite);

    if (mapWidth > 0 && mapHeight > 0) {
      this._createTexture(mapWidth, mapHeight);
    }
  }

  private _createTexture(w: number, h: number): void {
    this.renderTexture?.destroy(true);
    this.renderTexture = RenderTexture.create({ width: w, height: h });
    this.fogSprite.texture = this.renderTexture;
  }

  private _createExplorationMask(w: number, h: number): void {
    this.explorationMask?.destroy(true);
    this.explorationMask = RenderTexture.create({ width: w, height: h });
    this.explorationMaskCount = 0;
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

  private _drawArc(g: Graphics, cx: number, cy: number, r: number, a0: number, a1: number): void {
    g.moveTo(cx, cy);
    g.arc(cx, cy, r, a0, a1);
    g.closePath();
  }

  // Incrementally bake new circles into the exploration mask texture.
  // Only circles not yet baked (index >= explorationMaskCount) are drawn.
  // Renders without clear=true so previous circles accumulate.
  private _updateExplorationMask(circles: ExplorationCircle[], walls: WallDto[]): void {
    if (!this.explorationMask || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const newCircles = circles.slice(this.explorationMaskCount);
    if (newCircles.length === 0) return;

    const g = new Graphics();
    for (const c of newCircles) {
      const poly = walls.length > 0
        ? computeVisionPolygon(c.cx, c.cy, c.radius, c.startRad, c.endRad, walls)
        : [];
      if (poly.length >= 3) {
        g.moveTo(poly[0]!.x, poly[0]!.y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i]!.x, poly[i]!.y);
        g.closePath();
      } else {
        this._drawArc(g, c.cx, c.cy, c.radius, c.startRad, c.endRad);
      }
      g.fill({ color: 0xffffff });
    }
    // clear: false → accumulate onto existing mask content
    this.app.renderer.render({ container: g, target: this.explorationMask, clear: false });
    g.destroy();
    this.explorationMaskCount = circles.length;
  }

  buildBaseFog(config: FogRenderConfig, explorationHistory: ExplorationCircle[], walls: WallDto[] = []): void {
    this.cachedConfig = config;

    // Full rebuild if circle count decreased (reset) or mask doesn't exist yet.
    if (
      !this.explorationMask ||
      explorationHistory.length < this.explorationMaskCount
    ) {
      this._createExplorationMask(this.mapWidth, this.mapHeight);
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

    const scene = new Container();

    // 1. Base fog — full map at unexplored opacity
    const baseFog = new Graphics();
    baseFog.rect(0, 0, w, h);
    baseFog.fill({ color: fogColor, alpha: config.fogUnexploredOpacity });
    scene.addChild(baseFog);

    if (config.fogExplorationEnabled && this.explorationMask && this.explorationMaskCount > 0) {
      // 2. Erase explored areas — pre-baked mask Sprite, single draw call
      const eraseSprite = new Sprite(this.explorationMask);
      eraseSprite.blendMode = 'erase' as BLEND_MODES;
      scene.addChild(eraseSprite);

      // 3. Re-draw explored areas at lighter opacity using the same mask
      const overlaySprite = new Sprite(this.explorationMask);
      overlaySprite.tint = fogColor;
      overlaySprite.alpha = config.fogExploredOpacity;
      scene.addChild(overlaySprite);
    }

    // 4. Erase current vision — fully transparent where tokens can see
    const visionAndLights = [...this.cachedVisionShapes, ...this.cachedLightShapes];
    if (visionAndLights.length > 0) {
      const eraseVision = new Graphics();
      for (const shape of this.cachedVisionShapes) {
        if (shape.polygon && shape.polygon.length >= 3) {
          eraseVision.moveTo(shape.polygon[0]!.x, shape.polygon[0]!.y);
          for (let i = 1; i < shape.polygon.length; i++) {
            eraseVision.lineTo(shape.polygon[i]!.x, shape.polygon[i]!.y);
          }
          eraseVision.closePath();
        } else {
          this._drawArc(eraseVision, shape.cx, shape.cy, shape.radius, shape.startRad, shape.endRad);
        }
        eraseVision.fill({ color: 0xffffff });
      }
      for (const shape of this.cachedLightShapes) {
        if (shape.polygon && shape.polygon.length >= 3) {
          eraseVision.moveTo(shape.polygon[0]!.x, shape.polygon[0]!.y);
          for (let i = 1; i < shape.polygon.length; i++) {
            eraseVision.lineTo(shape.polygon[i]!.x, shape.polygon[i]!.y);
          }
          eraseVision.closePath();
        } else {
          this._drawArc(eraseVision, shape.cx, shape.cy, shape.radius, -Math.PI, Math.PI);
        }
        eraseVision.fill({ color: 0xffffff });
      }
      eraseVision.blendMode = 'erase' as BLEND_MODES;
      scene.addChild(eraseVision);
    }

    this.app.renderer.render({ container: scene, target: this.renderTexture, clear: true });
    scene.destroy({ children: true });
  }

  // Force full re-bake of exploration mask on next buildBaseFog (e.g. walls changed).
  invalidateExplorationMask(): void {
    this._createExplorationMask(this.mapWidth, this.mapHeight);
  }

  resetCaches(): void {
    this.cachedVisionShapes = [];
    this.cachedLightShapes = [];
    this.explorationMask?.destroy(true);
    this.explorationMask = null;
    this.explorationMaskCount = 0;
    this._render();
  }

  destroy(): void {
    this.fogSprite.destroy();
    this.renderTexture?.destroy(true);
    this.explorationMask?.destroy(true);
  }
}
