import { computed } from 'vue';
import { MapStore } from 'src/stores/map';
import { LightSourceStore } from 'src/stores/lightSource';
import type { useVision } from 'src/composables/map/useVision';

/** What the map shows of the current level: size, image, light, fog, portals. */
export function useStageDisplay(isMJ: () => boolean, visionShapes: () => ReturnType<typeof useVision>['visionShapes']['value']) {
  const map = MapStore();
  const lightSourceStore = LightSourceStore();

  // Map dimensions
  const MAP_WIDTH = computed(() => map.mapWidth);
  const MAP_HEIGHT = computed(() => map.mapHeight);
  const GRID_SIZE = computed(() => map.gridSize);
  const SHOW_GRID = computed(() => map.showGrid);
  const mapUrl = computed(() => map.mapUrl);
  const visiblePortals = computed(() => {
    const all = map.currentStage?.portals ?? [];
    if (isMJ()) return all;
    const shapes = visionShapes();
    return all.filter((p) =>
      shapes.some((s) => {
        const dx = p.posX - s.cx;
        const dy = p.posY - s.cy;
        return dx * dx + dy * dy <= s.radius * s.radius;
      }),
    );
  });

  // Light & fog from stage
  const lightProps = computed(() => {
    const s = map.currentStage;
    return {
      globalLightEnabled: s?.globalLightEnabled ?? false,
      globalLightIntensity: s?.globalLightIntensity ?? 1,
      globalLightColor: s?.globalLightColor ?? '#ffffff',
      globalLightAngle: s?.globalLightAngle ?? 45,
      ambientColor: s?.ambientColor ?? '#ffffff',
      ambientBrightness: s?.ambientBrightness ?? 1,
      ambientSaturation: s?.ambientSaturation ?? 1,
    };
  });
  const fogConfig = computed(() => {
    const s = map.currentStage;
    return {
      id: s?.id ?? '',
      enabled: !!s?.fogEnabled,
      explorationEnabled: !!s?.fogExplorationEnabled,
      unexploredOpacity: s?.fogUnexploredOpacity ?? 0.95,
      exploredOpacity: s?.fogExploredOpacity ?? 0.6,
      colorHex: s?.fogColorHex ?? '#000000',
      resolution: s?.fogResolution ?? 64,
    };
  });

  const dayNightEnabled = computed(() => map.currentStage?.dayNightEnabled ?? false);
  const staticLights = computed(() => lightSourceStore.getByStage(map.currentStage?.id ?? ''));

  return { MAP_WIDTH, MAP_HEIGHT, GRID_SIZE, SHOW_GRID, mapUrl, visiblePortals, lightProps, fogConfig, dayNightEnabled, staticLights };
}
