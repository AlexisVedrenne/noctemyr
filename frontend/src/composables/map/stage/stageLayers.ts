import { shallowRef } from 'vue';
import type { Viewport } from 'pixi-viewport';
import type { BackgroundLayer } from 'src/pixi/BackgroundLayer';
import type { CloudLayer } from 'src/pixi/CloudLayer';
import type { DayNightLayer } from 'src/pixi/DayNightLayer';
import type { FogLayer } from 'src/pixi/FogLayer';
import type { LightLayer } from 'src/pixi/LightLayer';
import type { PinLayer } from 'src/pixi/PinLayer';
import type { PixiTokenLayer } from 'src/pixi/PixiTokenLayer';
import type { VFXLayer } from 'src/pixi/VFXLayer';
import type { WallLayer } from 'src/pixi/WallLayer';
import type { WeatherLayer } from 'src/pixi/WeatherLayer';

/** Layers of the map: null until the stage is mounted, and after it is gone. */
export function createLayerRefs() {
  return {
    background: shallowRef<BackgroundLayer | null>(null),
    tokens: shallowRef<PixiTokenLayer | null>(null),
    pins: shallowRef<PinLayer | null>(null),
    lights: shallowRef<LightLayer | null>(null),
    fog: shallowRef<FogLayer | null>(null),
    walls: shallowRef<WallLayer | null>(null),
    dayNight: shallowRef<DayNightLayer | null>(null),
    vfx: shallowRef<VFXLayer | null>(null),
    weather: shallowRef<WeatherLayer | null>(null),
    clouds: shallowRef<CloudLayer | null>(null),
    viewport: shallowRef<Viewport | null>(null),
  };
}

export type StageLayers = ReturnType<typeof createLayerRefs>;

/** Destroys them in the order above: the viewport, their parent, goes last. */
export function destroyLayers(layers: StageLayers): void {
  for (const layer of Object.values(layers)) {
    layer.value?.destroy();
    layer.value = null;
  }
}
