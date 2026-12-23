import type { WeatherScene } from './WeatherScene';
import { rand } from './sceneTypes';
import { canvasTexture, dotTexture, noiseTexture, streakTexture } from './weatherTextures';
import type { WeatherType } from './weatherTypes';

/** What each weather is made of: sheets, particles, rain, lightning. */
export function buildWeather(k: WeatherScene, type: WeatherType): void {
  const I = k.intensity;
  const [dx, dy] = k.dir;

  switch (type) {
    case 'rain_light':
      k.rain(90 + Math.round(170 * I), 11 + 7 * I, 0.6, Math.round(10 + 25 * I));
      break;
    case 'rain_heavy':
      k.sheet(k.tex('streaks', () => streakTexture(256, 140)), 0xb8cce8, 0.22 + 0.25 * I, 0, 14 + 8 * I, 0.7, { x: 1, y: 1 });
      k.rain(220 + Math.round(230 * I), 17 + 9 * I, 1, Math.round(30 + 50 * I));
      break;
    case 'storm':
      k.sheet(k.tex('streaks', () => streakTexture(256, 140)), 0xaec2e0, 0.3 + 0.3 * I, 0, 18 + 10 * I, 1, { x: 1, y: 1 });
      k.rain(280 + Math.round(280 * I), 20 + 11 * I, 1.3, Math.round(40 + 60 * I));
      k.lightning();
      break;
    case 'fog': {
      // Two banks of fractal noise drifting apart: depth without a single flat veil.
      const soft = k.tex('noise-fog', () => noiseTexture(256, 0.36, 0.82));
      const fine = k.tex('noise-fine', () => noiseTexture(256, 0.42, 0.86));
      const drift = 0.25 + 0.35 * I;
      k.sheet(soft, 0xdfe7ec, 0.2 + 0.3 * I, dx * drift * 0.6, dy * drift * 0.6, 0, { x: 3.2, y: 3.2 }, 0.12, true);
      k.sheet(fine, 0xe9eff2, 0.1 + 0.2 * I, -dy * drift * 0.4 + dx * drift, dx * drift * 0.4 + dy * drift, 0, { x: 1.7, y: 1.7 }, 0.18, true);
      break;
    }
    case 'wind': {
      // Gust lines, leaves and dust that follow the wind and its gusts.
      const streaks = k.particles(k.tex('wind', () => canvasTexture(48, 2, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 48, 0);
        g.addColorStop(0, 'rgba(225,230,235,0)');
        g.addColorStop(0.5, 'rgba(225,230,235,0.6)');
        g.addColorStop(1, 'rgba(225,230,235,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 48, 2);
      })), Math.round(40 + 90 * I), 1.2, false, false, (z) => {
        const s = (6 + 12 * I) * (0.6 + 0.6 * z);
        return { vx: dx * s, vy: dy * s, alpha: 0.15 + 0.45 * z, scaleX: 1 + 3 * z * I, scaleY: 1, rotation: Math.atan2(dy, dx) };
      });
      k.followGusts(streaks);
      const leaf = k.tex('leaf', () => canvasTexture(12, 7, (ctx) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(6, 3.5, 5.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.moveTo(1, 3.5);
        ctx.lineTo(11, 3.5);
        ctx.stroke();
      }));
      const tints = [0x9c6b2f, 0xb58a3c, 0x6f7d32, 0x8a4b2a, 0xa65a24];
      k.particles(leaf, Math.round(10 + 34 * I), 1.1, true, false, (z) => {
        const s = (3 + 7 * I) * (0.5 + 0.7 * z);
        const sc = 0.7 + 0.9 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.55 + 0.4 * z, scaleX: sc, scaleY: sc,
          rotation: Math.random() * Math.PI * 2, tint: tints[Math.floor(Math.random() * tints.length)]!,
          swayAmp: rand(0.6, 1.8), swayFreq: rand(0.002, 0.005), spin: rand(-0.12, 0.12),
        };
      });
      k.particles(k.tex('dust', () => dotTexture(6, '205,190,160', 0.8)), Math.round(30 + 60 * I), 1, false, false, (z) => {
        const s = (4 + 9 * I) * (0.5 + 0.7 * z);
        return { vx: dx * s, vy: dy * s, alpha: 0.2 + 0.4 * z, scaleX: 0.4 + z, scaleY: 0.4 + z, swayAmp: 0.4, swayFreq: rand(0.003, 0.006) };
      });
      break;
    }
    case 'snow':
      if (I > 0.6) k.sheet(k.tex('noise-soft', () => noiseTexture(256, 0.3, 0.78)), 0xf2f6fa, (I - 0.6) * 0.5, dx * 0.6, dy * 0.6, 0.4, { x: 2.5, y: 2.5 }, 0.1, true);
      k.particles(k.tex('snow', () => dotTexture(8, '255,255,255', 1)), Math.round(60 + 150 * I), 0.5, false, false, (z) => {
        const s = 0.5 + 1.6 * z;
        const sc = 0.5 + 1.9 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.35 + 0.6 * z, scaleX: sc, scaleY: sc,
          swayAmp: 0.3 + 0.9 * z, swayFreq: rand(0.0012, 0.003),
        };
      });
      break;
    case 'blizzard': {
      // Whiteout bands racing along the wind, flakes stretched by their speed.
      const haze = k.tex('noise-soft', () => noiseTexture(256, 0.3, 0.78));
      k.sheet(haze, 0xeef3f8, 0.16 + 0.24 * I, 0, 6 + 10 * I, 0.9, { x: 2.2, y: 6 });
      k.sheet(haze, 0xffffff, 0.08 + 0.14 * I, 0, 10 + 14 * I, 1, { x: 1.4, y: 4 });
      k.particles(k.tex('snow', () => dotTexture(8, '255,255,255', 1)), Math.round(140 + 260 * I), 1.2, false, false, (z) => {
        const s = (2.5 + 8 * I) * (0.5 + 0.8 * z);
        const sc = 0.35 + 1.3 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.4 + 0.55 * z, scaleX: sc, scaleY: sc * (1 + 1.8 * z * I),
          rotation: k.along, swayAmp: 0.6 + 1.2 * z, swayFreq: rand(0.002, 0.005),
        };
      });
      break;
    }
    case 'sandstorm': {
      const dust = k.tex('noise-dust', () => noiseTexture(256, 0.25, 0.85));
      k.sheet(dust, 0xc98a48, 0.2 + 0.28 * I, 0, 5 + 9 * I, 0.8, { x: 2.6, y: 7 });
      k.sheet(dust, 0xe0ad6c, 0.1 + 0.18 * I, 0, 9 + 13 * I, 1, { x: 1.5, y: 5 });
      k.particles(k.tex('grain', () => dotTexture(6, '215,165,90', 0.9)), Math.round(120 + 220 * I), 1.3, false, false, (z) => {
        const s = (6 + 12 * I) * (0.5 + 0.8 * z);
        const sc = 0.4 + 1.4 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.3 + 0.55 * z, scaleX: sc, scaleY: sc * (1 + 3 * z * I),
          rotation: k.along, swayAmp: 0.8, swayFreq: rand(0.003, 0.007),
        };
      });
      break;
    }
    case 'ash': {
      // Grey flakes that flutter down, and a few embers glowing in and out.
      const flake = k.tex('ash', () => canvasTexture(10, 10, (ctx) => {
        ctx.fillStyle = 'rgba(95,90,86,0.95)';
        ctx.beginPath();
        const n = 6;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const r = 2.5 + Math.random() * 2.3;
          if (i === 0) ctx.moveTo(5 + Math.cos(a) * r, 5 + Math.sin(a) * r);
          else ctx.lineTo(5 + Math.cos(a) * r, 5 + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }));
      k.sheet(k.tex('noise-soft', () => noiseTexture(256, 0.3, 0.78)), 0x3b3632, 0.12 + 0.2 * I, dx * 0.3, dy * 0.3, 0, { x: 2.8, y: 2.8 }, 0.15, true);
      k.particles(flake, Math.round(70 + 170 * I), 0.4, true, false, (z) => {
        const s = 0.4 + 1.2 * z;
        const sc = 0.6 + 1.6 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.35 + 0.55 * z, scaleX: sc, scaleY: sc * rand(0.6, 1),
          rotation: Math.random() * Math.PI * 2, swayAmp: 0.4 + 0.9 * z, swayFreq: rand(0.0015, 0.0035), spin: rand(-0.04, 0.04),
        };
      });
      const embers = k.particles(k.tex('ember', () => dotTexture(16, '255,150,60', 1)), Math.round(10 + 30 * I), 0.3, false, true, (z) => {
        const s = 0.3 + 0.9 * z;
        const sc = 0.4 + 0.8 * z;
        return {
          vx: dx * s, vy: dy * s, alpha: 0.6 + 0.4 * z, scaleX: sc, scaleY: sc,
          swayAmp: 0.6 + 0.8 * z, swayFreq: rand(0.002, 0.004), flicker: rand(0.5, 0.9),
        };
      });
      embers.blendMode = 'add';
      break;
    }
  }
}
