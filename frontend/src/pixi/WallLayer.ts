import { Graphics, RenderTexture, Sprite, type Application } from 'pixi.js';
import type { Container } from 'pixi.js';
import type { WallDto, WallType } from 'src/interfaces/api/map/wallDto';

const WALL_COLOR: Record<WallType, number> = {
  solid:     0xFF4444, // rouge vif
  invisible: 0xC084FC, // violet — "barrière magique invisible"
  door:      0xFBBF24, // ambre
  window:    0x60A5FA, // bleu ciel
};

const WALL_WIDTH_RATIO: Record<WallType, number> = {
  solid:     0.08,
  invisible: 0.05,
  door:      0.08,
  window:    0.06,
};

// Alpha en mode préparation
const WALL_ALPHA: Record<WallType, number> = {
  solid:     0.90,
  invisible: 0.80,
  door:      0.90,
  window:    0.75,
};


export class WallLayer {
  private app: Application;
  private mapWidth: number;
  private mapHeight: number;
  private renderTexture: RenderTexture | null = null;
  readonly wallSprite: Sprite;

  private _walls: WallDto[] = [];
  private _isMJ = false;
  private _isPreparation = false;
  private _gridSize = 64;
  private _selectedWallId: string | null = null;
  private _preview: { x1: number; y1: number; x2: number; y2: number; type: WallType } | null = null;
  private _anchor: { x: number; y: number } | null = null;
  private _snapTarget: { x: number; y: number } | null = null;

  constructor(app: Application, parent: Container, mapWidth: number, mapHeight: number) {
    this.app = app;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;

    this.wallSprite = new Sprite();
    parent.addChild(this.wallSprite);

    if (mapWidth > 0 && mapHeight > 0) {
      this._createTexture(mapWidth, mapHeight);
    }
  }

  private _createTexture(w: number, h: number): void {
    this.renderTexture?.destroy(true);
    this.renderTexture = RenderTexture.create({ width: w, height: h });
    this.wallSprite.texture = this.renderTexture;
  }

  setSize(w: number, h: number): void {
    if (w === this.mapWidth && h === this.mapHeight) return;
    this.mapWidth = w;
    this.mapHeight = h;
    if (w > 0 && h > 0) {
      this._createTexture(w, h);
      this._redraw();
    }
  }

  private _drawSegment(g: Graphics, x1: number, y1: number, x2: number, y2: number, type: WallType, alpha: number, selected = false): void {
    const color = selected ? 0xffffff : (WALL_COLOR[type] ?? 0xe53935);
    const baseWidth = (WALL_WIDTH_RATIO[type] ?? 0.08) * this._gridSize;
    const width = selected ? baseWidth * 1.6 : baseWidth;
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color, width, alpha, cap: 'round' });
    g.circle(x1, y1, width * 0.6).fill({ color, alpha });
    g.circle(x2, y2, width * 0.6).fill({ color, alpha });
    // Endpoint drag handles
    if (selected) {
      const hr = this._gridSize * 0.14;
      g.circle(x1, y1, hr).stroke({ color: 0xffffff, width: 2, alpha: 1 });
      g.circle(x2, y2, hr).stroke({ color: 0xffffff, width: 2, alpha: 1 });
    }
  }

  private _redraw(): void {
    if (!this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const g = new Graphics();

    const isPrep = this._isMJ && this._isPreparation;

    for (const wall of this._walls) {
      if (!isPrep) continue;
      if (wall.type === 'invisible' && !this._isMJ) continue;
      const isSelected = wall.id === this._selectedWallId;
      const baseAlpha = WALL_ALPHA[wall.type] ?? 0.85;
      const alpha = (wall.type === 'window' || wall.type === 'door') && wall.isDoorOpen
        ? baseAlpha * 0.38
        : baseAlpha;
      this._drawSegment(g, wall.x1, wall.y1, wall.x2, wall.y2, wall.type, alpha, isSelected);
    }

    if (this._preview) {
      const p = this._preview;
      this._drawSegment(g, p.x1, p.y1, p.x2, p.y2, p.type, 0.45);
    }

    if (isPrep && this._anchor) {
      const r = this._gridSize * 0.13;
      g.circle(this._anchor.x, this._anchor.y, r).fill({ color: 0xffffff, alpha: 0.9 });
      g.circle(this._anchor.x, this._anchor.y, r * 1.7).stroke({ color: 0xffffff, width: 1.5, alpha: 0.35 });
    }

    if (isPrep && this._snapTarget) {
      const r = this._gridSize * 0.18;
      g.circle(this._snapTarget.x, this._snapTarget.y, r).stroke({ color: 0xA78BFA, width: 2.5, alpha: 0.90 });
      g.circle(this._snapTarget.x, this._snapTarget.y, r * 0.35).fill({ color: 0xA78BFA, alpha: 0.85 });
    }

    this.app.renderer.render({ container: g, target: this.renderTexture, clear: true });
    g.destroy();
  }

  setWalls(walls: WallDto[], isMJ: boolean, isPreparation: boolean, gridSize = 64, selectedWallId: string | null = null): void {
    this._walls = walls;
    this._isMJ = isMJ;
    this._isPreparation = isPreparation;
    this._gridSize = gridSize;
    this._selectedWallId = selectedWallId;
    this._redraw();
  }

  setPreview(x1: number, y1: number, x2: number, y2: number, type: WallType): void {
    this._preview = { x1, y1, x2, y2, type };
    this._redraw();
  }

  clearPreview(): void {
    if (!this._preview) return;
    this._preview = null;
    this._redraw();
  }

  setAnchor(pos: { x: number; y: number } | null): void {
    this._anchor = pos;
    this._redraw();
  }

  setSnapTarget(pos: { x: number; y: number } | null): void {
    this._snapTarget = pos;
    this._redraw();
  }

  destroy(): void {
    this.renderTexture?.destroy(true);
    this.wallSprite.destroy();
  }
}
