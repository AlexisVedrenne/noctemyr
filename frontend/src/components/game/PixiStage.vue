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
import { ref, shallowRef, onMounted, onBeforeUnmount, watch, watchEffect, nextTick, computed } from 'vue';
import type { Application } from 'pixi.js';
import type { ShallowRef } from 'vue';
import { Viewport } from 'pixi-viewport';
import { usePixiApp } from 'src/composables/usePixiApp';
import { BackgroundLayer } from 'src/pixi/BackgroundLayer';
import { PixiTokenLayer } from 'src/pixi/PixiTokenLayer';
import { LightLayer } from 'src/pixi/LightLayer';
import { PinLayer } from 'src/pixi/PinLayer';
import { FogLayer } from 'src/pixi/FogLayer';
import type { FogRenderConfig } from 'src/pixi/FogLayer';
import { WallLayer } from 'src/pixi/WallLayer';
import type { WallDto, WallEditorMode } from 'src/interfaces/api/map/wallDto';
import { DayNightLayer } from 'src/pixi/DayNightLayer';
import { VFXLayer } from 'src/pixi/VFXLayer';
import { WeatherLayer } from 'src/pixi/WeatherLayer';
import type { WeatherType } from 'src/pixi/WeatherLayer';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import { useFogExploration } from 'src/composables/useFogExploration';
import { TokenStore } from 'src/stores/token';
import { WallStore } from 'src/stores/wall';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { VisionShape, LightShape } from 'src/composables/useVision';
const props = defineProps<{
  // Map / background
  mapUrl?: string;
  mapWidth?: number;
  mapHeight?: number;
  gridSize?: number;
  panX?: number;
  panY?: number;
  scale?: number;
  ambientColor?: string;
  ambientBrightness?: number;
  ambientSaturation?: number;
  // Tokens
  tokens?: TokenDto[];
  visibleTokenIds?: Set<string>;
  selectedTokenId?: string | null;
  isMJ?: boolean;
  currentUserId?: string | null;
  apiBase?: string;
  // Lights
  viewerTokens?: TokenDto[];
  fogEnabled?: boolean;
  // Pins
  pins?: MapPinDto[];
  isPreparation?: boolean;
  pinDragOverride?: { pinId: string; x: number; y: number } | null;
  hoveredPinId?: string | null;
  // Fog
  fogConfig?: FogRenderConfig;
  visionShapes?: VisionShape[];
  lightShapes?: LightShape[];
  mapStageId?: string;
  // Walls
  walls?: WallDto[];
  wallMode?: WallEditorMode | null;
  wallAnchor?: { x: number; y: number } | null;
  wallPreviewPos?: { x: number; y: number } | null;
  wallSnapTarget?: { x: number; y: number } | null;
  selectedWallId?: string | null;
  // DayNight
  dayNightEnabled?: boolean;
  timeOfDay?: number;
  staticLights?: LightSourceDto[];
  // Weather
  weatherType?: string;
  weatherIntensity?: number;
  weatherWindAngle?: number | null | undefined;
  // Grid
  showGrid?: boolean;
}>();

const emit = defineEmits<{
  thunder: [delayMs: number];
  'stage-ready': [];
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
const bgLayer = shallowRef<BackgroundLayer | null>(null);
const viewport = shallowRef<Viewport | null>(null);
const tokenLayer = shallowRef<PixiTokenLayer | null>(null);
const lightLayer = shallowRef<LightLayer | null>(null);
const pinLayer = shallowRef<PinLayer | null>(null);
const fogLayer = shallowRef<FogLayer | null>(null);
const wallLayer = shallowRef<WallLayer | null>(null);
const dayNightLayer = shallowRef<DayNightLayer | null>(null);
const vfxLayer = shallowRef<VFXLayer | null>(null);
const weatherLayer = shallowRef<WeatherLayer | null>(null);

const tokenStore = TokenStore();
const wallStore = WallStore();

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

const {
  explorationHistory,
  accumulateExploration,
  saveAllCharacterExplorations,
  loadExplorationForAllTokens,
  loadExplorationForSelectedToken,
  clearCharacterExploration: clearExploration,
  resetExploration,
} = useFogExploration();

// Tracks last doorStateVersion seen in walls watcher to distinguish door-toggle vs geometry change.
let lastSeenDoorVersion = wallStore.doorStateVersion;

// Throttle for exploration history accumulation
let updateHistoryTimeout: ReturnType<typeof setTimeout> | null = null;
// Debounce for auto-save
let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;
// Debounce for light texture rebuilds during rapid door toggles.
// Flag set by walls watcher before DayNight watcher fires (same tick, registration order).
let _skipNextDayNightSync = false;
let lightRebuildTimer: ReturnType<typeof setTimeout> | null = null;
let visionLightTimer: ReturnType<typeof setTimeout> | null = null;
let doorVisionRafId: number | null = null;
const initialLoadDone = ref(false);

function updateFog(): void {
  const fl = fogLayer.value;
  const config = props.fogConfig;
  if (!fl || !config) return;

  // Sync map dimensions — may be 0 at FogLayer construction time if map not yet loaded
  fl.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0);

  if (!config.fogEnabled) {
    fl.setVisible(false);
    return;
  }

  // MJ without selected token → full visibility, hide fog
  if (props.isMJ && !tokenStore.selected.tokenId) {
    fl.setVisible(false);
    return;
  }

  fl.setVisible(true);

  if (config.fogExplorationEnabled) {
    accumulateExploration(props.visionShapes ?? [], props.lightShapes ?? []);
  }

  fl.buildBaseFog(config, explorationHistory.value, props.walls ?? []);
  fl.updateCurrentVision(props.visionShapes ?? [], props.lightShapes ?? []);
}

function scheduleLightRebuild(doorOnly = false): void {
  if (lightRebuildTimer) clearTimeout(lightRebuildTimer);
  lightRebuildTimer = setTimeout(() => {
    syncLights();
    // Door-only toggles skip DayNight rebuild — the darkness overlay is unaffected by a single
    // door opening (only matters if a light source sits flush against the door, extremely rare).
    // This removes the most expensive RenderTexture rebuild from the door interaction path.
    if (!doorOnly) syncDayNight();
    lightRebuildTimer = null;
  }, 30);
}

function scheduleVisionLightSync(): void {
  if (visionLightTimer) clearTimeout(visionLightTimer);
  visionLightTimer = setTimeout(() => {
    syncLights();
    visionLightTimer = null;
  }, 80);
}

function throttledUpdateHistory(): void {
  if (updateHistoryTimeout) return;
  updateHistoryTimeout = setTimeout(() => {
    const config = props.fogConfig;
    if (config?.fogExplorationEnabled) {
      accumulateExploration(props.visionShapes ?? [], props.lightShapes ?? []);
      if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
      autoSaveTimeout = setTimeout(() => {
        void saveAllCharacterExplorations(props.mapStageId ?? '');
        autoSaveTimeout = null;
      }, 2000);
    }
    if (props.fogConfig) {
      fogLayer.value?.buildBaseFog(props.fogConfig, explorationHistory.value, props.walls ?? []);
      fogLayer.value?.updateCurrentVision(props.visionShapes ?? [], props.lightShapes ?? []);
    }
    updateHistoryTimeout = null;
  }, 100);
}

function resetFog(): void {
  resetExploration();
  fogLayer.value?.resetCaches();
  updateFog();
}

function revealAll(): void {
  fogLayer.value?.setVisible(false);
}

function clearCharacterExploration(characterId: string): void {
  clearExploration(characterId);
  fogLayer.value?.resetCaches();
  updateFog();
}

async function saveExplorationManual(): Promise<void> {
  await saveAllCharacterExplorations(props.mapStageId ?? '');
}

async function loadFogForTokens(): Promise<void> {
  if (!props.mapStageId) return;
  await loadExplorationForAllTokens(
    props.tokens ?? [],
    props.mapStageId,
    props.isMJ ?? false,
    props.currentUserId ?? null,
  );
  updateFog();
}

async function loadFogForSelectedToken(): Promise<void> {
  if (!props.mapStageId) return;
  await loadExplorationForSelectedToken(
    props.tokens ?? [],
    props.mapStageId,
    props.isMJ ?? false,
    props.currentUserId ?? null,
    props.selectedTokenId ?? null,
  );
  updateFog();
}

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
  viewport,
  showTokenHover: (x, y, wCells, hCells, gridSize) => tokenLayer.value?.showHover(x, y, wCells, hCells, gridSize),
  hideTokenHover: () => tokenLayer.value?.hideHover(),
  showTokenGhost: (x, y, wCells, hCells, gridSize) => tokenLayer.value?.showGhost(x, y, wCells, hCells, gridSize),
  updateFog,
  resetFog,
  revealAll,
  clearCharacterExploration,
  saveExplorationManual,
  setWallsDirect: (walls, selectedWallId) =>
    wallLayer.value?.setWalls(walls, props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, selectedWallId),
});

function syncViewport(): void {
  const vp = viewport.value;
  if (!vp) return;
  vp.position.set(props.panX ?? 0, props.panY ?? 0);
  vp.scale.set(props.scale ?? 1);
}

function syncTokens(): void {
  const tl = tokenLayer.value;
  if (!tl) return;
  tl.setTokens(
    props.tokens ?? [],
    props.visibleTokenIds ?? new Set(),
    props.selectedTokenId ?? null,
    props.isMJ ?? false,
    props.currentUserId ?? null,
    props.gridSize ?? 64,
    props.apiBase ?? '',
  );
}

watchEffect(() => {
  const pl = pinLayer.value;
  if (!pl) return;
  pl.setPins(
    props.pins ?? [],
    props.isMJ ?? false,
    props.pinDragOverride ?? null,
    props.hoveredPinId ?? null,
  );
});

function syncLights(): void {
  const ll = lightLayer.value;
  if (!ll) return;
  ll.setLights(props.tokens ?? [], props.visibleTokenIds ?? new Set(), props.gridSize ?? 64, props.walls ?? []);
  ll.setVisionTints(props.viewerTokens ?? [], props.gridSize ?? 64, props.fogEnabled ?? false);

  // Players only see static lights within their vision range
  let staticLightsToRender = props.staticLights ?? [];
  if (!props.isMJ) {
    const shapes = props.visionShapes ?? [];
    staticLightsToRender = staticLightsToRender.filter((light) =>
      shapes.some((shape) => {
        const dx = light.positionX - shape.cx;
        const dy = light.positionY - shape.cy;
        return dx * dx + dy * dy <= shape.radius * shape.radius;
      }),
    );
  }
  ll.setStaticLights(staticLightsToRender, props.walls ?? []);
}

function syncDayNight(): void {
  const dl = dayNightLayer.value;
  if (!dl) return;
  if (!props.dayNightEnabled) {
    dl.darkSprite.visible = false;
    return;
  }
  const tokenLightsAll = (props.tokens ?? []).filter((t) => t.character?.lightEnabled);
  dl.update(
    props.timeOfDay ?? 12,
    tokenLightsAll,
    props.staticLights ?? [],
    props.walls ?? [],
    props.gridSize ?? 64,
  );
}

async function loadBackground(bg: BackgroundLayer): Promise<void> {
  const w = props.mapWidth ?? 0;
  const h = props.mapHeight ?? 0;
  const url = props.mapUrl ?? '';

  if (url && w && h) {
    await bg.loadMap(url, w, h);
    bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
  }
  syncViewport();
}

onMounted(async () => {
  if (!rootRef.value) return;
  await nextTick();
  const application = await initApp(rootRef.value);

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
  viewport.value = vp;

  const bg = new BackgroundLayer(vp);
  bgLayer.value = bg;

  const wl = new WallLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  wallLayer.value = wl;
  // Initialize immediately so _isMJ/_isPreparation are correct before any watcher fires.
  wl.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);

  const tl = new PixiTokenLayer(vp, application.ticker);
  tokenLayer.value = tl;

  const pl = new PinLayer(vp);
  pinLayer.value = pl;

  // Render order: bg → walls → tokens → pins → daynight (darkness, multiply) → lights (glow, add) → fog → vfx → ruler
  // Ruler must be topmost viewport layer so it's visible above fog, daynight and lights.
  const dl = new DayNightLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  dayNightLayer.value = dl;

  const ll = new LightLayer(application, vp, application.ticker);
  lightLayer.value = ll;

  const fl = new FogLayer(application, vp, props.mapWidth ?? 0, props.mapHeight ?? 0);
  fogLayer.value = fl;

  const vfl = new VFXLayer(vp, application.ticker);
  vfxLayer.value = vfl;

  // WeatherLayer — above FogLayer, below VFX
  const wth = new WeatherLayer(application);
  wth.onThunder = (delayMs) => emit('thunder', delayMs);
  weatherLayer.value = wth;
  wth.setWeather((props.weatherType ?? 'none') as WeatherType, props.weatherIntensity ?? 0.5, props.weatherWindAngle);

  await loadBackground(bg);
  syncTokens();
  syncLights();
  syncDayNight();

  // Initial fog load
  if (props.fogConfig?.fogEnabled) {
    if ((props.tokens ?? []).length > 0) {
      initialLoadDone.value = true;
      await loadFogForTokens();
    } else {
      updateFog();
    }
  }

  emit('stage-ready');
});

onBeforeUnmount(() => {
  if (updateHistoryTimeout) clearTimeout(updateHistoryTimeout);
  if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
  if (lightRebuildTimer) clearTimeout(lightRebuildTimer);
  if (visionLightTimer) clearTimeout(visionLightTimer);
  if (doorVisionRafId !== null) cancelAnimationFrame(doorVisionRafId);
  bgLayer.value?.destroy();
  bgLayer.value = null;
  tokenLayer.value?.destroy();
  tokenLayer.value = null;
  pinLayer.value?.destroy();
  pinLayer.value = null;
  lightLayer.value?.destroy();
  lightLayer.value = null;
  fogLayer.value?.destroy();
  fogLayer.value = null;
  wallLayer.value?.destroy();
  wallLayer.value = null;
  dayNightLayer.value?.destroy();
  dayNightLayer.value = null;
  vfxLayer.value?.destroy();
  vfxLayer.value = null;
  weatherLayer.value?.destroy();
  weatherLayer.value = null;
  viewport.value?.destroy();
  viewport.value = null;
  destroyApp();
});

// Scene change — reload map + redraw
watch(
  () => props.mapUrl,
  async (url) => {
    const bg = bgLayer.value;
    const vp = viewport.value;
    const w = props.mapWidth ?? 0;
    const h = props.mapHeight ?? 0;
    if (!bg || !vp || !url || !w || !h) return;
    vp.resize(undefined, undefined, w, h);
    await bg.loadMap(url, w, h);
    if (props.mapUrl !== url || !bgLayer.value) return;
    bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
    fogLayer.value?.setSize(w, h);
    wallLayer.value?.setSize(w, h);
    dayNightLayer.value?.setSize(w, h);
    updateFog();
    syncViewport();
    _stageReadyFlags.bg = true;
    checkAndEmitReady();
  },
);

// Pan/zoom
watch(
  () => [props.panX, props.panY, props.scale] as [number | undefined, number | undefined, number | undefined],
  () => syncViewport(),
);

// Ambiance
watch(
  () => [props.ambientBrightness, props.ambientSaturation, props.ambientColor] as [number | undefined, number | undefined, string | undefined],
  ([brightness, saturation, color]) => {
    const bg = bgLayer.value;
    const w = props.mapWidth ?? 0;
    const h = props.mapHeight ?? 0;
    if (!bg || !w || !h) return;
    bg.setAmbiance(brightness ?? 1, saturation ?? 1, color ?? '#ffffff', w, h);
  },
);

// Tokens
watch(
  () => [props.tokens, props.visibleTokenIds, props.selectedTokenId, props.isMJ] as const,
  () => syncTokens(),
  { deep: true },
);

// Lights — structural changes: immediate rebuild
watch(
  () => [props.tokens, props.visibleTokenIds, props.fogEnabled, props.staticLights, props.isMJ] as const,
  () => syncLights(),
  { deep: true },
);

// Lights — viewer position/vision polygon: debounced to avoid RenderTexture rebuild on every movement frame
// visionShapes changes every pixel of movement; 80ms debounce caps rebuilds to ~12/sec instead of ~30/sec
watch(
  () => [props.viewerTokens, props.visionShapes] as const,
  () => scheduleVisionLightSync(),
  { deep: true },
);

// Fog — isMJ change
watch(
  () => props.isMJ,
  () => updateFog(),
);

// Fog — config change
const fogConfigKey = ref('');
watch(
  () => {
    const c = props.fogConfig;
    if (!c) return '';
    return `${c.fogEnabled}|${c.fogExplorationEnabled}|${c.fogUnexploredOpacity}|${c.fogExploredOpacity}|${c.fogColorHex}`;
  },
  (newKey) => {
    if (newKey !== fogConfigKey.value) {
      fogConfigKey.value = newKey;
      updateFog();
    }
  },
);

// Fog — real-time vision clearing (not throttled)
watch(
  () =>
    [...(props.visionShapes ?? []), ...(props.lightShapes ?? [])]
      .map((s) => `${s.cx.toFixed(0)}:${s.cy.toFixed(0)}:${s.radius}`)
      .join('|'),
  () => {
    const fl = fogLayer.value;
    const config = props.fogConfig;
    if (!fl || !config?.fogEnabled) return;
    if (props.isMJ && !tokenStore.selected.tokenId) return;
    fl.updateCurrentVision(props.visionShapes ?? [], props.lightShapes ?? []);
  },
);

// Fog — exploration history accumulation (throttled)
const tokenHistoryKey = ref('');
watch(
  () =>
    (props.visionShapes ?? [])
      .map((s) => `${s.token.id}:${Math.round(s.cx / 10)}:${Math.round(s.cy / 10)}`)
      .join('|'),
  (newKey) => {
    if (newKey !== tokenHistoryKey.value) {
      tokenHistoryKey.value = newKey;
      throttledUpdateHistory();
    }
  },
);

// Fog — initial load when tokens arrive
watch(
  () => (props.tokens ?? []).length,
  async (newLen) => {
    if (newLen > 0 && !initialLoadDone.value && props.fogConfig?.fogEnabled) {
      initialLoadDone.value = true;
      await loadFogForTokens();
    }
  },
);

// Fog — reload when selected token changes
watch(
  () => tokenStore.selected.tokenId,
  async () => {
    await loadFogForSelectedToken();
  },
);

// Walls — geometry or door-state changed: rebuild accordingly.
// Door toggles (isDoorOpen/isDoorLocked only) skip the expensive exploration-mask rebuild.
watch(
  () => [props.walls, props.isMJ, props.isPreparation, props.gridSize] as const,
  () => {
    const currentDoorVersion = wallStore.doorStateVersion;
    const isDoorOnlyChange = currentDoorVersion !== lastSeenDoorVersion;
    lastSeenDoorVersion = currentDoorVersion;

    wallLayer.value?.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);
    dayNightLayer.value?.invalidateLightPolygons();
    lightLayer.value?.invalidateLightPolygons();
    if (isDoorOnlyChange) {
      // Door toggle: debounce light rebuild (no DayNight) + defer fog vision to RAF.
      // Deferring to RAF pushes the expensive visionShapes raycasting out of the interaction frame
      // so the door visually opens immediately without a synchronous main-thread freeze.
      _skipNextDayNightSync = true;
      scheduleLightRebuild(true);
      if (props.fogConfig?.fogEnabled) {
        if (doorVisionRafId !== null) cancelAnimationFrame(doorVisionRafId);
        doorVisionRafId = requestAnimationFrame(() => {
          doorVisionRafId = null;
          fogLayer.value?.updateCurrentVision(props.visionShapes ?? [], props.lightShapes ?? []);
        });
      }
    } else {
      _skipNextDayNightSync = false;
      syncLights();
      if (props.fogConfig) {
        fogLayer.value?.invalidateExplorationMask();
        fogLayer.value?.buildBaseFog(props.fogConfig, explorationHistory.value, props.walls ?? []);
        fogLayer.value?.updateCurrentVision(props.visionShapes ?? [], props.lightShapes ?? []);
      }
    }
  },
  { deep: true },
);

// Walls — selection only: redraw highlights, no fog/light recalc
watch(
  () => props.selectedWallId,
  () => {
    wallLayer.value?.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);
  },
);

watch(
  () => [props.wallMode, props.wallAnchor, props.wallPreviewPos, props.wallSnapTarget] as const,
  () => {
    const wl = wallLayer.value;
    if (!wl) return;
    const anchor = props.wallAnchor;
    const preview = props.wallPreviewPos;
    const mode = props.wallMode;
    if (anchor && preview && mode && mode !== 'select') {
      wl.setPreview(anchor.x, anchor.y, preview.x, preview.y, mode);
    } else {
      wl.clearPreview();
    }
    wl.setAnchor(anchor && mode && mode !== 'select' ? anchor : null);
    wl.setSnapTarget(mode && mode !== 'select' ? (props.wallSnapTarget ?? null) : null);
  },
);

// DayNight — re-render when time, lights or walls change
watch(
  () => [props.dayNightEnabled, props.timeOfDay, props.staticLights, props.walls, props.tokens] as const,
  () => {
    if (_skipNextDayNightSync) {
      // Walls watcher already scheduled a debounced rebuild — don't double-allocate textures.
      _skipNextDayNightSync = false;
    } else {
      syncDayNight();
    }
    if (props.dayNightEnabled) {
      dayNightLayer.value?.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0);
    }
  },
  { deep: true },
);

// Grid show/hide toggle handled reactively by gridOverlayStyle computed

// Weather
watch(
  () => [props.weatherType, props.weatherIntensity, props.weatherWindAngle] as const,
  ([type, intensity, windAngle]) => {
    weatherLayer.value?.setWeather((type ?? 'none') as WeatherType, intensity ?? 0.5, windAngle);
  },
);

// Fog — reset and reload on stage change
watch(
  () => props.mapStageId,
  async () => {
    resetReadyFlags();
    fogLayer.value?.resetCaches();
    resetExploration();

    if (!props.fogConfig?.fogEnabled) {
      initialLoadDone.value = false;
      _stageReadyFlags.fog = true;
      checkAndEmitReady();
      return;
    }

    // If tokens are already present, reload immediately (count may not change between stages)
    if ((props.tokens ?? []).length > 0) {
      initialLoadDone.value = true;
      await loadFogForTokens();
    } else {
      initialLoadDone.value = false;
    }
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
