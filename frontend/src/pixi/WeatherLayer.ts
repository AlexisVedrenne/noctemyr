import { Container, type Application, type Texture, type Ticker } from 'pixi.js';
import { setInverseMask } from './inverseMask';
import type { SceneEnv } from './weather/sceneTypes';
import { WeatherScene } from './weather/WeatherScene';
import { DEFAULT_WIND_ANGLE, type WeatherType } from './weather/weatherTypes';

/** Length of the cross-fade between two weathers (ms). */
const FADE_MS = 1500;

/**
 * Screen-space weather above the map. Every change (on, off, another weather, another
 * intensity or wind) cross-fades: the old weather fades out while the new one fades in, both
 * still moving. Textures are made once and shared by the weathers.
 */
export class WeatherLayer {
  readonly container: Container;

  private app: Application;
  private airRoot = new Container();
  /** Masked by the roofs (inverse mask): nothing falls under a roof. */
  private fallRoot = new Container();
  private topRoot = new Container();
  private scenes: { scene: WeatherScene; p: number; target: 0 | 1 }[] = [];
  private type: WeatherType = 'none';
  private intensity = 0.5;
  private windAngle = 0;
  private builtW = 0;
  private builtH = 0;
  private tickFn: ((t: Ticker) => void) | null = null;
  private texCache = new Map<string, Texture>();

  /** Called when lightning strikes. */
  onThunder: ((delayMs: number) => void) | null = null;

  constructor(app: Application) {
    this.app = app;
    this.container = new Container();
    this.container.label = 'WeatherLayer';
    this.container.addChild(this.airRoot, this.fallRoot, this.topRoot);
    // Screen-space: child of stage, above viewport
    app.stage.addChild(this.container);
  }

  /**
   * Roofs: `mask` = their polygons drawn in map space (a Graphics inside the viewport, so it
   * follows pan and zoom); rain, snow, dust, leaves and ash are cut out under them. null = none.
   */
  setRoofMask(mask: Container | null): void {
    setInverseMask(this.fallRoot, mask);
  }

  setWeather(type: WeatherType, intensity: number, windAngle?: number | null): void {
    const angle = windAngle != null ? windAngle : DEFAULT_WIND_ANGLE[type] ?? 0;
    const i = Math.max(0, Math.min(1, intensity));
    if (type === this.type && i === this.intensity && angle === this.windAngle) return;
    // The very first weather of the page appears at once (no fade from nothing on load).
    const fade = this.builtW > 0;
    this.type = type;
    this.intensity = i;
    this.windAngle = angle;
    this._switch(fade);
  }

  destroy(): void {
    this._stopTick();
    for (const s of this.scenes) s.scene.destroy();
    this.scenes = [];
    for (const tex of this.texCache.values()) tex.destroy(true);
    this.texCache.clear();
    this.container.destroy({ children: true });
  }

  /** Fade the weathers in place out and the new one in (`fade` false: at once). */
  private _switch(fade: boolean): void {
    if (!fade) {
      for (const s of this.scenes) s.scene.destroy();
      this.scenes = [];
    }
    for (const s of this.scenes) s.target = 0;
    this.builtW = this.app.screen.width;
    this.builtH = this.app.screen.height;
    if (this.type !== 'none') {
      const env: SceneEnv = {
        W: this.builtW,
        H: this.builtH,
        tex: (key, make) => {
          let tex = this.texCache.get(key);
          if (!tex) {
            tex = make();
            this.texCache.set(key, tex);
          }
          return tex;
        },
        thunder: (delay) => this.onThunder?.(delay),
      };
      const scene = new WeatherScene(env, this.type, this.intensity, this.windAngle);
      scene.alpha = fade ? 0 : 1;
      this.airRoot.addChild(scene.air);
      this.fallRoot.addChild(scene.fall);
      this.topRoot.addChild(scene.top);
      this.scenes.push({ scene, p: fade ? 0 : 1, target: 1 });
    }
    this._startTick();
  }

  private _startTick(): void {
    if (this.tickFn || !this.scenes.length) return;
    const tick = (ticker: Ticker) => {
      // The canvas was resized: lay the weather out again on the new screen, at once.
      if (this.app.screen.width !== this.builtW || this.app.screen.height !== this.builtH) {
        this._switch(false);
        return;
      }
      const dt = Math.min(ticker.deltaMS, 100);
      for (const s of [...this.scenes]) {
        if (s.p !== s.target) {
          s.p = s.target ? Math.min(1, s.p + dt / FADE_MS) : Math.max(0, s.p - dt / FADE_MS);
          s.scene.alpha = s.p * s.p * (3 - 2 * s.p);
        }
        if (s.target === 0 && s.p <= 0) {
          s.scene.destroy();
          this.scenes.splice(this.scenes.indexOf(s), 1);
          continue;
        }
        s.scene.step(dt, s.target === 1);
      }
      if (!this.scenes.length) this._stopTick();
    };
    this.tickFn = tick;
    this.app.ticker.add(tick);
  }

  private _stopTick(): void {
    if (this.tickFn) {
      this.app.ticker.remove(this.tickFn);
      this.tickFn = null;
    }
  }
}
