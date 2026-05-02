import { Texture } from 'pixi.js';
import { api } from 'src/boot/axios';

const _cache = new Map<string, Promise<Texture>>();

export async function loadTextureCached(url: string): Promise<Texture> {
  const hit = _cache.get(url);
  if (hit) return hit;

  // Axios → Blob URL same-origin avoids WebGL texImage2D SecurityError.
  // Mirror of BackgroundLayer.loadTextureFromUrl pattern.
  const p: Promise<Texture> = (async () => {
    const res = await api.get(url, { responseType: 'blob' });
    const blob = res.data as Blob;
    const blobUrl = URL.createObjectURL(blob);
    return new Promise<Texture>((resolve, reject) => {
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(blobUrl); resolve(Texture.from(img)); };
      img.onerror = () => { URL.revokeObjectURL(blobUrl); reject(new Error(`[PixiTextureCache] failed: ${url}`)); };
      img.src = blobUrl;
    });
  })();

  _cache.set(url, p);
  return p;
}

export function clearTextureCache(): void {
  _cache.clear();
}
