<template>
  <div ref="rootRef" class="pixi-stage-root">
    <div
      v-if="showGrid !== false && (mapWidth ?? 0) > 0 && (mapHeight ?? 0) > 0"
      class="grid-overlay"
      :style="gridOverlayStyle"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, nextTick, computed } from 'vue';
import type { ShallowRef } from 'vue';
import { Container, type Application } from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import { usePixiApp } from 'src/composables/map/usePixiApp';
import { createLayerRefs, destroyLayers } from 'src/composables/map/stage/stageLayers';
import type { PixiStageProps } from 'src/composables/map/stage/stageProps';
import { useStageBackground } from 'src/composables/map/stage/useStageBackground';
import { useStageFog } from 'src/composables/map/stage/useStageFog';
import { useStageSky } from 'src/composables/map/stage/useStageSky';
import { useStagePins, useStageTokens } from 'src/composables/map/stage/useStageTokens';
import { useStageWalls } from 'src/composables/map/stage/useStageWalls';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { BackgroundLayer } from 'src/pixi/BackgroundLayer';
import { CloudLayer } from 'src/pixi/CloudLayer';
import { DayNightLayer } from 'src/pixi/DayNightLayer';
import { FogLayer } from 'src/pixi/FogLayer';
import { LightLayer } from 'src/pixi/LightLayer';
import { PinLayer } from 'src/pixi/PinLayer';
import { PixiTokenLayer } from 'src/pixi/PixiTokenLayer';
import { VFXLayer } from 'src/pixi/VFXLayer';
import { WallLayer } from 'src/pixi/WallLayer';
import { WeatherLayer } from 'src/pixi/WeatherLayer';
import type { WeatherType } from 'src/pixi/weather/weatherTypes';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

const props = defineProps<PixiStageProps>();

const emit = defineEmits<{
  thunder: [delayMs: number];
  'stage-ready': [];
  /** The WebGL context was lost (GPU reset, hidden tab under memory pressure): the page builds a new stage. */
  'context-lost': [];
}>();

let _stageReadyFlags = { bg: false, fog: false };

function resetReadyFlags(): void {
  _stageReadyFlags = { bg: !props.mapUrl, fog: false };
}

function checkAndEmitReady(): void {
  if (_stageReadyFlags.bg && _stageReadyFlags.fog) {
    emit('stage-ready');
  }
}

const rootRef = ref<HTMLDivElement | null>(null);
const { app, initApp, destroyApp } = usePixiApp();
const layers = createLayerRefs();
const { reduced: reducedMotion } = useReducedMotion();

const gridOverlayStyle = computed(() => {
  const g = props.gridSize ?? 64;
  const s = props.scale ?? 1;
  const cellPx = g * s;
  return {
    left: `${props.panX ?? 0}px`,
    top: `${props.panY ?? 0}px`,
    width: `${(props.mapWidth ?? 0) * s}px`,
    height: `${(props.mapHeight ?? 0) * s}px`,
    backgroundSize: `${cellPx}px ${cellPx}px`,
  };
});

// The order counts: each one registers its watchers, run in this order for the same change.
useStagePins(props, layers);
const { syncViewport, loadBackground } = useStageBackground(props, layers, () => {
  updateFog();
  syncDayNight();
}, () => {
  _stageReadyFlags.bg = true;
  checkAndEmitReady();
});
const { syncTokens, syncLights, scheduleLightRebuild } = useStageTokens(props, layers, reducedMotion);
const {
  updateFog, resetFog, revealAll, clearCharacterExploration, saveExplorationManual,
  onStageChanged, loadFirstFog, rebuildForWalls,
} = useStageFog(props, layers);
useStageWalls(props, layers, { syncLights, scheduleLightRebuild, rebuildFog: rebuildForWalls });
const { syncDayNight, syncClouds, createRoofMasks } = useStageSky(props, layers, reducedMotion);

defineExpose<{
  app: ShallowRef<Application | null>;
  viewport: ShallowRef<Viewport | null>;
  showTokenHover: (x: number, y: number, wCells: number, hCells: number, gridSize: number) => void;
  hideTokenHover: () => void;
  showTokenGhost: (x: number, y: number, wCells: number, hCells: number, gridSize: number) => void;
  updateFog: () => void;
  resetFog: () => void;
  revealAll: () => void;
  clearCharacterExploration: (characterId: string) => void;
  saveExplorationManual: () => Promise<void>;
  setWallsDirect: (walls: WallDto[], selectedWallId: string | null) => void;
}>({
  app,
  viewport: layers.viewport,
  showTokenHover: (x, y, wCells, hCells, gridSize) => layers.tokens.value?.showHover(x, y, wCells, hCells, gridSize),
  hideTokenHover: () => layers.tokens.value?.hideHover(),
  showTokenGhost: (x, y, wCells, hCells, gridSize) => layers.tokens.value?.showGhost(x, y, wCells, hCells, gridSize),
  updateFog,
  resetFog,
  revealAll,
  clearCharacterExploration,
  saveExplorationManual,
  setWallsDirect: (walls, selectedWallId) =>
    layers.walls.value?.setWalls(walls, props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, selectedWallId),
});

onMounted(async () => {
  if (!rootRef.value) return;
  await nextTick();
  const application = await initApp(rootRef.value);
  // Lost context: Pixi gets it back and uploads the images again, but not what lives only on the
  // GPU (fog, vision, light halos, night: render textures) — a player then saw the whole map like a
  // GM (bug of the second session). The page builds a new stage instead.
  application.canvas.addEventListener('webglcontextlost', () => emit('context-lost'));

  const w = rootRef.value.clientWidth || window.innerWidth;
  const h = rootRef.value.clientHeight || window.innerHeight;

  const vp = new Viewport({
    screenWidth: w,
    screenHeight: h,
    worldWidth: props.mapWidth ?? w,
    worldHeight: props.mapHeight ?? h,
    events: application.renderer.events,
    ticker: application.ticker,
  });
  application.stage.addChild(vp);
  layers.viewport.value = vp;
  // The page's pan / zoom from the start (a stage built again keeps the view).
  syncViewport();

  const bg = new BackgroundLayer(vp);
  layers.background.value = bg;

  const wl = new WallLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  layers.walls.value = wl;
  // Initialize immediately so _isMJ/_isPreparation are correct before any watcher fires.
  wl.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);

  const tl = new PixiTokenLayer(vp, application.ticker);
  layers.tokens.value = tl;

  const pl = new PinLayer(vp);
  layers.pins.value = pl;

  // Render order: bg → walls → tokens → pins → daynight (darkness, multiply) → lights (glow, add) → fog → vfx → ruler
  // Ruler must be topmost viewport layer so it's visible above fog, daynight and lights.
  const dl = new DayNightLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  layers.dayNight.value = dl;

  // Speaking rings above DayNightLayer so they're not darkened by night
  const speakingRingsContainer = new Container();
  vp.addChild(speakingRingsContainer);
  tl.setSpeakingLayer(speakingRingsContainer);

  const ll = new LightLayer(application, vp, application.ticker);
  layers.lights.value = ll;

  // Cloud shadows: above the tokens and the light halos (an added halo would wash the shade
  // out), below the fog. Night = no clouds, so they never darken the darkness.
  const cl = new CloudLayer(vp, application.ticker);
  cl.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0, props.gridSize ?? 64);
  layers.clouds.value = cl;
  // Clouds follow the hour on screen (also during a time-lapse); null = no day / night cycle.
  dl.onTime = (hour) => cl.setTimeOfDay(hour);
  syncClouds();

  const fl = new FogLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  layers.fog.value = fl;

  const vfl = new VFXLayer(vp, application.ticker);
  layers.vfx.value = vfl;

  // WeatherLayer — above FogLayer, below VFX
  const wth = new WeatherLayer(application);
  wth.onThunder = (delayMs) => emit('thunder', delayMs);
  layers.weather.value = wth;
  wth.setWeather((props.weatherType ?? 'none') as WeatherType, props.weatherIntensity ?? 0.5, props.weatherWindAngle);
  createRoofMasks(vp);

  await loadBackground(bg);
  syncTokens();
  syncLights();
  syncDayNight();

  await loadFirstFog();

  emit('stage-ready');
});

onBeforeUnmount(() => {
  destroyLayers(layers);
  destroyApp();
});

// Another level: fog of its own, then ready. Registered after the watchers of the composables.
watch(
  () => props.mapStageId,
  async () => {
    resetReadyFlags();
    const loading = onStageChanged();
    if (loading) await loading;
    _stageReadyFlags.fog = true;
    checkAndEmitReady();
  },
);
</script>

<style scoped>
.pixi-stage-root {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
}

.pixi-stage-root :deep(canvas) {
  display: block;
  position: absolute;
  top: 0;
  left: 0;
}

.grid-overlay {
  position: absolute;
  pointer-events: none;
  z-index: 20;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.35) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.35) 1px, transparent 1px);
}
</style>
