<template>
  <div ref="rootRef" class="pixi-stage-root" />
</template>

<script setup lang="ts">
import { ref, shallowRef, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import type { Application } from 'pixi.js';
import type { ShallowRef } from 'vue';
import { Viewport } from 'pixi-viewport';
import { usePixiApp } from 'src/composables/usePixiApp';
import { BackgroundLayer } from 'src/pixi/BackgroundLayer';
import { PixiTokenLayer } from 'src/pixi/PixiTokenLayer';
import { LightLayer } from 'src/pixi/LightLayer';
import { PinLayer } from 'src/pixi/PinLayer';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';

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
}>();

const rootRef = ref<HTMLDivElement | null>(null);
const { app, initApp, destroyApp } = usePixiApp();
const bgLayer = shallowRef<BackgroundLayer | null>(null);
const viewport = shallowRef<Viewport | null>(null);
const tokenLayer = shallowRef<PixiTokenLayer | null>(null);
const lightLayer = shallowRef<LightLayer | null>(null);
const pinLayer = shallowRef<PinLayer | null>(null);

defineExpose<{
  app: ShallowRef<Application | null>;
  viewport: ShallowRef<Viewport | null>;
  showTokenHover: (x: number, y: number, wCells: number, hCells: number, gridSize: number) => void;
  hideTokenHover: () => void;
}>({
  app,
  viewport,
  showTokenHover: (x, y, wCells, hCells, gridSize) => tokenLayer.value?.showHover(x, y, wCells, hCells, gridSize),
  hideTokenHover: () => tokenLayer.value?.hideHover(),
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

function syncPins(): void {
  const pl = pinLayer.value;
  if (!pl) return;
  pl.setPins(
    props.pins ?? [],
    props.isMJ ?? false,
    props.isPreparation ?? false,
    props.gridSize ?? 64,
    props.pinDragOverride ?? null,
    props.hoveredPinId ?? null,
  );
}

function syncLights(): void {
  const ll = lightLayer.value;
  if (!ll) return;
  ll.setLights(props.tokens ?? [], props.visibleTokenIds ?? new Set(), props.gridSize ?? 64);
  ll.setVisionTints(props.viewerTokens ?? [], props.gridSize ?? 64, props.fogEnabled ?? false);
}

async function initBackground(vp: Viewport): Promise<void> {
  const bg = new BackgroundLayer(vp);
  bgLayer.value = bg;

  const w = props.mapWidth ?? 0;
  const h = props.mapHeight ?? 0;
  const url = props.mapUrl ?? '';

  if (url && w && h) {
    await bg.loadMap(url, w, h);
    bg.drawGrid(w, h, props.gridSize ?? 64);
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

  const tl = new PixiTokenLayer(vp, application.ticker);
  tokenLayer.value = tl;

  const pl = new PinLayer(vp);
  pinLayer.value = pl;

  const ll = new LightLayer(vp, application.ticker);
  lightLayer.value = ll;

  await initBackground(vp);
  syncTokens();
  syncPins();
  syncLights();
});

onBeforeUnmount(() => {
  bgLayer.value?.destroy();
  bgLayer.value = null;
  tokenLayer.value?.destroy();
  tokenLayer.value = null;
  pinLayer.value?.destroy();
  pinLayer.value = null;
  lightLayer.value?.destroy();
  lightLayer.value = null;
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
    bg.drawGrid(w, h, props.gridSize ?? 64);
    bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
    syncViewport();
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

// Pins
watch(
  () => [props.pins, props.isMJ, props.isPreparation, props.pinDragOverride, props.hoveredPinId] as const,
  () => syncPins(),
  { deep: true },
);

// Lights
watch(
  () => [props.tokens, props.visibleTokenIds, props.viewerTokens, props.fogEnabled] as const,
  () => syncLights(),
  { deep: true },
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
</style>
