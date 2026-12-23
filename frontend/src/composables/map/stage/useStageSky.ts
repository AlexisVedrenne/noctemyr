import { watch, type Ref } from 'vue';
import { Graphics } from 'pixi.js';
import type { Viewport } from 'pixi-viewport';
import { lightHiddenWithToken } from 'src/pixi/LightLayer';
import { DEFAULT_WIND_ANGLE, type WeatherType } from 'src/pixi/weather/weatherTypes';
import type { StageProps } from './stageProps';
import type { StageLayers } from './stageLayers';

/** Day and night, weather, clouds, and the roofs that keep the rain out. */
export function useStageSky(props: StageProps, layers: StageLayers, reducedMotion: Ref<boolean>) {
  /** Level the sky was last drawn for: a new level shows its hour at once (no time-lapse). */
  let skyStageId: string | null | undefined;
  function syncDayNight(): void {
    const dl = layers.dayNight.value;
    if (!dl) return;
    const instant = skyStageId !== props.mapStageId;
    skyStageId = props.mapStageId;
    dl.reducedMotion = reducedMotion.value;
    dl.setEnabled(!!props.dayNightEnabled, instant);
    if (!props.dayNightEnabled) return;
    dl.setTime(props.timeOfDay ?? 12, instant);
    const visibleIds = props.visibleTokenIds ?? new Set<string>();
    const tokenLightsAll = (props.tokens ?? []).filter(
      (t) => t.character?.lightEnabled && !lightHiddenWithToken(t, visibleIds),
    );
    dl.update(
      tokenLightsAll,
      props.staticLights ?? [],
      props.walls ?? [],
      props.gridSize ?? 64,
    );
  }

  // DayNight — re-render when time, lights, walls or the tokens seen change (limited lights hide)
  watch(
    () => [props.dayNightEnabled, props.timeOfDay, props.staticLights, props.walls, props.tokens, props.visibleTokenIds, props.gridSize] as const,
    () => {
      syncDayNight();
      if (props.dayNightEnabled) {
        layers.dayNight.value?.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0);
      }
    },
    { deep: true },
  );

  // Roofs → mask of the falling weather
  let roofMask: Graphics | null = null;
  let cloudRoofMask: Graphics | null = null;
  function syncRoofs(): void {
    if (!roofMask) return;
    const polys = (props.roofs ?? []).filter((r) => r.points.length >= 3);
    for (const g of [roofMask, cloudRoofMask]) {
      if (!g) continue;
      g.clear();
      for (const r of polys) g.poly(r.points.flatMap((p) => [p.x, p.y])).fill({ color: 0xffffff });
    }
    layers.weather.value?.setRoofMask(polys.length ? roofMask : null);
    layers.clouds.value?.setRoofMask(polys.length ? cloudRoofMask : null);
  }
  watch(() => props.roofs, syncRoofs, { deep: true });

  // Weather
  watch(
    () => [props.weatherType, props.weatherIntensity, props.weatherWindAngle] as const,
    ([type, intensity, windAngle]) => {
      layers.weather.value?.setWeather((type ?? 'none') as WeatherType, intensity ?? 0.5, windAngle);
    },
  );

  // Clouds: direction = the weather wind; shade fades out at night (only with a day / night cycle)
  function syncClouds(): void {
    const cl = layers.clouds.value;
    if (!cl) return;
    const type = (props.weatherType ?? 'none') as WeatherType;
    cl.setClouds(props.cloudDensity ?? 0, props.cloudSpeed ?? 0.5, props.weatherWindAngle ?? DEFAULT_WIND_ANGLE[type] ?? 0);
  }
  watch(
    () => [props.cloudDensity, props.cloudSpeed, props.weatherType, props.weatherWindAngle] as const,
    syncClouds,
  );
  watch(() => props.gridSize, () => layers.clouds.value?.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0, props.gridSize ?? 64));

  /** Roofs: their polygons in map space (inside the viewport, so the mask follows pan and zoom). */
  function createRoofMasks(vp: Viewport): void {
    // Inverse mask of what falls.
    roofMask = new Graphics();
    roofMask.label = 'RoofMask';
    vp.addChild(roofMask);
    // A mask serves one target: the clouds get their own copy of the roofs.
    cloudRoofMask = new Graphics();
    cloudRoofMask.label = 'CloudRoofMask';
    vp.addChild(cloudRoofMask);
    syncRoofs();
  }

  return { syncDayNight, syncClouds, createRoofMasks };
}
