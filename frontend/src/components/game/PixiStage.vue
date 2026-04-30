<template>
  <div ref="rootRef" class="pixi-stage-root" />
</template>

<script setup lang="ts">
import { ref, shallowRef, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import type { Application } from 'pixi.js';
import type { ShallowRef } from 'vue';
import { usePixiApp } from 'src/composables/usePixiApp';
import { BackgroundLayer } from 'src/pixi/BackgroundLayer';

const props = defineProps<{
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
}>();

const rootRef = ref<HTMLDivElement | null>(null);
const { app, initApp, destroyApp } = usePixiApp();
const bgLayer = shallowRef<BackgroundLayer | null>(null);

defineExpose<{ app: ShallowRef<Application | null> }>({ app });

async function initBackground(application: Application) {
  const bg = new BackgroundLayer(application);
  bgLayer.value = bg;

  const w = props.mapWidth ?? 0;
  const h = props.mapHeight ?? 0;
  const url = props.mapUrl ?? '';

  if (url && w && h) {
    console.log(url)
    await bg.loadMap(url, w, h);
    bg.drawGrid(w, h, props.gridSize ?? 64);
    bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
  }
  bg.setPanZoom(props.panX ?? 0, props.panY ?? 0, props.scale ?? 1);
}

onMounted(async () => {
  if (!rootRef.value) return;
  await nextTick();
  const application = await initApp(rootRef.value);
  await initBackground(application);
});

onBeforeUnmount(() => {
  bgLayer.value?.destroy();
  bgLayer.value = null;
  destroyApp();
});

// Scene change — reload map + redraw
watch(
  () => props.mapUrl,
  async (url) => {
    const bg = bgLayer.value;
    const w = props.mapWidth ?? 0;
    const h = props.mapHeight ?? 0;
    if (!bg || !url || !w || !h) return;
    await bg.loadMap(url, w, h);
    bg.drawGrid(w, h, props.gridSize ?? 64);
    bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
    bg.setPanZoom(props.panX ?? 0, props.panY ?? 0, props.scale ?? 1);
  },
);

// Pan/zoom — immediate pour catcher les valeurs déjà définies à l'init
watch(
  () => [props.panX, props.panY, props.scale] as [number | undefined, number | undefined, number | undefined],
  ([panX, panY, scale]) => {
    bgLayer.value?.setPanZoom(panX ?? 0, panY ?? 0, scale ?? 1);
  },
  { immediate: true },
);

// Ambiance — tuple assertion pour typage correct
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
