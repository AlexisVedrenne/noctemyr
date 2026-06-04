import { Graphics, RenderTexture, Sprite, type Application } from 'pixi.js';
import type { Container } from 'pixi.js';
import type { WallDto, WallType } from 'src/interfaces/api/map/wallDto';

const WALL_COLOR: Record<WallType, number> = {
  solid: 0xe53935,
  invisible: 0x5C5C5C,
  door: 0xfdd835,
  window: 0x64b5f6,
};

const WALL_WIDTH_RATIO: Record<WallType, number> = {
  solid: 0.08,
  invisible: 0.04,
  door: 0.08,
  window: 0.06,
};

const WALL_ALPHA: Record<WallType, number> = {
  solid: 0.85,
  invisible: 0.85,
  door: 0.85,
  window: 0.7,
};

export class WallLayer {
  private app: Application;
  private mapWidth: number;
  private mapHeight: number;
  private renderTexture: RenderTexture | null = null;
  readonly wallSprite: Sprite;

  // Separate Graphics overlay for editor UI (preview, anchor, snap, selection highlight).
  // Drawn directly by Pixi each frame — no RT render needed for editor interactions.
  // Exposed so PixiStage can attach it at the top z-order (above fog/daynight).
  readonly editorOverlay: Graphics;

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

    // editorOverlay is NOT added here — PixiStage attaches it after all layers
    // so it sits above fog/daynight in z-order.
    this.editorOverlay = new Graphics();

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
      this._redrawWalls();
      this._redrawEditor();
    }
  }

  private _drawSegment(g: Graphics, x1: number, y1: number, x2: number, y2: number, type: WallType, alpha: number, selected = false): void {
    const color = selected ? 0xffffff : (WALL_COLOR[type] ?? 0xe53935);
    const baseWidth = (WALL_WIDTH_RATIO[type] ?? 0.08) * this._gridSize;
    const width = selected ? baseWidth * 1.6 : baseWidth;
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color, width, alpha, cap: 'round' });
    g.circle(x1, y1, width * 0.6).fill({ color, alpha });
    g.circle(x2, y2, width * 0.6).fill({ color, alpha });
    if (selected) {
      const hr = this._gridSize * 0.14;
      g.circle(x1, y1, hr).stroke({ color: 0xffffff, width: 2, alpha: 1 });
      g.circle(x2, y2, hr).stroke({ color: 0xffffff, width: 2, alpha: 1 });
    }
  }

  // Renders all wall geometry to the RenderTexture. Called only on wall CRUD or map resize.
  private _redrawWalls(): void {
    if (!this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const g = new Graphics();

    const showWalls = this._isMJ && this._isPreparation;

    for (const wall of this._walls) {
      if (!showWalls) continue;
      if (wall.type === 'invisible' && !this._isMJ) continue;
      const alpha = (wall.type === 'window' || wall.type === 'door') && wall.isDoorOpen
        ? (WALL_ALPHA[wall.type] ?? 0.85) * 0.38
        : (WALL_ALPHA[wall.type] ?? 0.85);
      this._drawSegment(g, wall.x1, wall.y1, wall.x2, wall.y2, wall.type, alpha);
    }

    this.app.renderer.render({ container: g, target: this.renderTexture, clear: true });
    g.destroy();
  }

  // Redraws ephemeral editor UI onto the persistent editorOverlay Graphics.
  // No RT render — Graphics.clear() + primitives is essentially free.
  // Called on: selection change, preview/anchor/snap updates, wall CRUD.
  // No showWalls guard here: methods that call _redrawEditor() are only invoked
  // when wallMode is active (i.e. MJ in Preparation), so the guard is redundant.
  // Wall geometry visibility is still gated by showWalls in _redrawWalls().
  private _redrawEditor(): void {
    this.editorOverlay.clear();

    // Selected wall — white highlight + endpoint drag handles drawn above wall geometry.
    if (this._selectedWallId) {
      const wall = this._walls.find((w) => w.id === this._selectedWallId);
      if (wall) {
        const alpha = (wall.type === 'window' || wall.type === 'door') && wall.isDoorOpen
          ? (WALL_ALPHA[wall.type] ?? 0.85) * 0.38
          : (WALL_ALPHA[wall.type] ?? 0.85);
        this._drawSegment(this.editorOverlay, wall.x1, wall.y1, wall.x2, wall.y2, wall.type, alpha, true);
      }
    }

    // Preview wall (ghost while drawing a new segment).
    if (this._preview) {
      const p = this._preview;
      this._drawSegment(this.editorOverlay, p.x1, p.y1, p.x2, p.y2, p.type, 0.45);
    }

    // Anchor point indicator.
    if (this._anchor) {
      const r = this._gridSize * 0.13;
      this.editorOverlay.circle(this._anchor.x, this._anchor.y, r).fill({ color: 0xffffff, alpha: 0.9 });
      this.editorOverlay.circle(this._anchor.x, this._anchor.y, r * 1.7).stroke({ color: 0xffffff, width: 1.5, alpha: 0.35 });
    }

    // Snap target indicator.
    if (this._snapTarget) {
      const r = this._gridSize * 0.18;
      this.editorOverlay.circle(this._snapTarget.x, this._snapTarget.y, r).stroke({ color: 0xA78BFA, width: 2.5, alpha: 0.90 });
      this.editorOverlay.circle(this._snapTarget.x, this._snapTarget.y, r * 0.35).fill({ color: 0xA78BFA, alpha: 0.85 });
    }
  }

  setWalls(walls: WallDto[], isMJ: boolean, isPreparation: boolean, gridSize = 64, selectedWallId: string | null = null): void {
    this._walls = walls;
    this._isMJ = isMJ;
    this._isPreparation = isPreparation;
    this._gridSize = gridSize;
    this._selectedWallId = selectedWallId;
    this._redrawWalls();
    this._redrawEditor();
  }

  // Lightweight selection update — only redraws the editor overlay, not the wall RT.
  setSelectedWallId(id: string | null): void {
    if (this._selectedWallId === id) return;
    this._selectedWallId = id;
    this._redrawEditor();
  }

  setPreview(x1: number, y1: number, x2: number, y2: number, type: WallType): void {
    this._preview = { x1, y1, x2, y2, type };
    this._redrawEditor();
  }

  clearPreview(): void {
    if (!this._preview) return;
    this._preview = null;
    this._redrawEditor();
  }

  setAnchor(pos: { x: number; y: number } | null): void {
    this._anchor = pos;
    this._redrawEditor();
  }

  setSnapTarget(pos: { x: number; y: number } | null): void {
    this._snapTarget = pos;
    this._redrawEditor();
  }

  destroy(): void {
    this.renderTexture?.destroy(true);
    this.wallSprite.destroy();
    this.editorOverlay.destroy();
  }
}
