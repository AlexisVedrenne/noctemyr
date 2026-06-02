import { Container, Sprite, Graphics, Texture, ColorMatrixFilter } from 'pixi.js';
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
  // gridGraphics est enfant direct du viewport (parent), pas du container background.
  // Garanti au-dessus du sprite de fond sans dépendre de l'ordre Pixi dans le container.
  private gridGraphics: Graphics;
  private ambientGraphics: Graphics;
  private loadedUrl = '';
  private _destroyed = false;
  private _filter: ColorMatrixFilter | null = null;
  private _parent: Container;

  constructor(parent: Container) {
    this._parent = parent;
    this.container = new Container();
    this.gridGraphics = new Graphics();
    this.ambientGraphics = new Graphics();
    this.container.addChild(this.ambientGraphics);
    parent.addChild(this.container);
    parent.addChild(this.gridGraphics);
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

    // Stale: newer loadMap called while awaiting, or layer destroyed
    if (url !== this.loadedUrl || this._destroyed) return;

    if (this.bgSprite) {
      this._clearFilter();
      this.container.removeChild(this.bgSprite);
      this.bgSprite.destroy();
      this.bgSprite = null;
    }
    this.bgSprite = new Sprite(texture);
    this.bgSprite.width = width;
    this.bgSprite.height = height;
    this.container.addChildAt(this.bgSprite, 0);
  }

  drawGrid(/* width, height, gridSize — CSS overlay in PixiStage handles rendering */): void {
    if (this._destroyed) return;
    this.gridGraphics.clear();
    // Grid rendering delegated to CSS overlay in PixiStage.vue
  }

  setAmbiance(brightness: number, saturation: number, color: string, width: number, height: number): void {
    if (this._destroyed) return;

    // Only apply ColorMatrixFilter when values are non-neutral.
    // A pass-through filter still goes through FilterPipe which triggers a Pixi.js 8 batcher
    // null-reference bug (_DefaultBatcher2.break) when it's the first renderable in the scene.
    const needsFilter = this.bgSprite && (Math.abs(brightness - 1) > 0.01 || Math.abs(saturation - 1) > 0.01);
    this._clearFilter();
    if (needsFilter && this.bgSprite) {
      const filter = new ColorMatrixFilter();
      filter.brightness(Math.max(0, brightness), false);
      filter.saturate(saturation - 1, true);
      this.bgSprite.filters = [filter];
      this._filter = filter;
    }

    this.ambientGraphics.clear();
    this.ambientGraphics.blendMode = 'normal';
    const isNeutral = !color || color === '#ffffff' || color === '#FFFFFF';
    if (!isNeutral && width && height) {
      const colorNum = parseInt(color.replace('#', ''), 16);
      this.ambientGraphics.rect(0, 0, width, height);
      // Use normal alpha blend — 'multiply' also routes through FilterPipe in Pixi.js 8
      this.ambientGraphics.fill({ color: colorNum, alpha: 0.18 });
    }
  }

  private _clearFilter(): void {
    if (this._filter) {
      if (this.bgSprite) this.bgSprite.filters = null;
      this._filter.destroy();
      this._filter = null;
    }
  }

  destroy(): void {
    this._destroyed = true;
    this._clearFilter();
    this.container.destroy({ children: true });
    this._parent.removeChild(this.gridGraphics);
    this.gridGraphics.destroy();
  }
}
