import { Texture } from 'pixi.js';

// Textures of the weathers, drawn once on a canvas (WeatherLayer keeps them).

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  return Texture.from(canvas);
}

/**
 * Seamless (tileable) fractal value noise: 4 octaves, each twice as fine and half as strong
 * (fBm). Scrolled as a tiling sprite it gives drifting fog banks, dust clouds, whiteout.
 * `lo` / `hi` set the contrast: below `lo` clear, above `hi` thick.
 */
export function noiseTexture(size: number, lo: number, hi: number): Texture {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (const period of [4, 8, 16, 32]) {
    const lattice = Float32Array.from({ length: period * period }, () => Math.random());
    const cell = size / period;
    for (let y = 0; y < size; y++) {
      const gy = y / cell;
      const y0 = Math.floor(gy) % period;
      const y1 = (y0 + 1) % period;
      const fy = gy - Math.floor(gy);
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = x / cell;
        const x0 = Math.floor(gx) % period;
        const x1 = (x0 + 1) % period;
        const fx = gx - Math.floor(gx);
        const sx = fx * fx * (3 - 2 * fx);
        const top = lattice[y0 * period + x0]! + (lattice[y0 * period + x1]! - lattice[y0 * period + x0]!) * sx;
        const bottom = lattice[y1 * period + x0]! + (lattice[y1 * period + x1]! - lattice[y1 * period + x0]!) * sx;
        out[y * size + x]! += (top + (bottom - top) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  return canvasTexture(size, size, (ctx) => {
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < out.length; i++) {
      const v = Math.min(1, Math.max(0, (out[i]! / total - lo) / (hi - lo)));
      const a = v * v * (3 - 2 * v);
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
  });
}

/** Faint vertical streaks wrapping top to bottom: a "sheet" of rain seen from above. */
export function streakTexture(size: number, count: number): Texture {
  return canvasTexture(size, size, (ctx) => {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size;
      const len = 30 + Math.random() * 110;
      const y = Math.random() * size;
      const a = 0.05 + Math.random() * 0.2;
      for (const oy of [y, y - size]) {
        const g = ctx.createLinearGradient(0, oy, 0, oy + len);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, `rgba(255,255,255,${a})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, oy, 1 + Math.random(), len);
      }
    }
  });
}

/** Soft round dot (snow, dust, embers). */
export function dotTexture(size: number, rgb: string, center: number): Texture {
  return canvasTexture(size, size, (ctx) => {
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${rgb},${center})`);
    g.addColorStop(0.45, `rgba(${rgb},${center * 0.7})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}
