import { Container, Sprite, Graphics, Texture, ColorMatrixFilter } from 'pixi.js';
import type { Application } from 'pixi.js';
import { api } from 'src/boot/axios';

// Assets.load (fetch) et new Image() sans crossOrigin → texImage2D SecurityError WebGL.
// Solution : fetch via Axios (headers auth) → Blob URL same-origin → texImage2D OK.
async function loadTextureFromUrl(url: string): Promise<Texture> {
  const response = await api.get(url, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(response.data as Blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(blobUrl);
      resolve(Texture.from(img));
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error(`[BackgroundLayer] image load failed: ${url}`));
    };
    img.src = blobUrl;
  });
}

export class BackgroundLayer {
  readonly container: Container;
  private bgSprite: Sprite | null = null;
  private gridGraphics: Graphics;
  private ambientGraphics: Graphics;
  private loadedUrl = '';

  constructor(app: Application) {
    this.container = new Container();
    this.gridGraphics = new Graphics();
    this.ambientGraphics = new Graphics();
    this.container.addChild(this.gridGraphics);
    this.container.addChild(this.ambientGraphics);
    app.stage.addChildAt(this.container, 0);
  }

  async loadMap(url: string, width: number, height: number): Promise<void> {
    if (!url || url === this.loadedUrl) return;
    this.loadedUrl = url;

    let texture: Texture;
    try {
      texture = await loadTextureFromUrl(url);
    } catch (e) {
      console.error('[BackgroundLayer] loadMap failed:', e);
      this.loadedUrl = '';
      return;
    }

    if (this.bgSprite) {
      this.container.removeChild(this.bgSprite);
      this.bgSprite.destroy();
      this.bgSprite = null;
    }
    this.bgSprite = new Sprite(texture);
    this.bgSprite.width = width;
    this.bgSprite.height = height;
    this.container.addChildAt(this.bgSprite, 0);
  }

  drawGrid(width: number, height: number, gridSize: number): void {
    this.gridGraphics.clear();
    if (!gridSize || !width || !height) return;
    for (let x = 0; x <= width; x += gridSize) {
      this.gridGraphics.moveTo(x, 0).lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      this.gridGraphics.moveTo(0, y).lineTo(width, y);
    }
    this.gridGraphics.stroke({ width: 1, color: 0xffffff, alpha: 0.12 });
  }

  setAmbiance(brightness: number, saturation: number, color: string, width: number, height: number): void {
    if (this.bgSprite) {
      const filter = new ColorMatrixFilter();
      filter.brightness(Math.max(0, brightness), false);
      filter.saturate(saturation - 1, true);
      this.bgSprite.filters = [filter];
    }

    this.ambientGraphics.clear();
    const isNeutral = !color || color === '#ffffff' || color === '#FFFFFF';
    if (!isNeutral && width && height) {
      const colorNum = parseInt(color.replace('#', ''), 16);
      this.ambientGraphics.rect(0, 0, width, height);
      this.ambientGraphics.fill({ color: colorNum, alpha: 0.12 });
      this.ambientGraphics.blendMode = 'multiply';
    }
  }

  setPanZoom(panX: number, panY: number, scale: number): void {
    this.container.x = panX;
    this.container.y = panY;
    this.container.scale.set(scale);
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
