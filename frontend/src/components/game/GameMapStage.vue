<template>
  <div class="map-viewport">
    <div
      class="map-stage"
      :style="stageStyle"
      @wheel.passive="$emit('wheel', $event)"
      @mousedown="$emit('pointerdown', $event)"
      @mousemove="$emit('pointermove', $event)"
      @mouseup="$emit('pointerup', $event)"
      @mouseleave="$emit('pointerup', $event)"
      @dragover.prevent
      @drop="$emit('drop', $event)"
      @click="$emit('click', $event)"
      @dblclick="$emit('dblclick', $event)"
      @contextmenu.prevent="$emit('contextmenu', $event)"
    >
      <!-- Background: hidden when Pixi renders it (hideBg=true) -->
      <div v-if="!hideBg" class="scene-bg" :style="bgFilterStyle">
        <img
          class="map-image"
          :width="mapWidth"
          :height="mapHeight"
          :src="mapUrl"
          draggable="false"
        />
        <div
          class="map-grid"
          :style="{
            width: mapWidth + 'px',
            height: mapHeight + 'px',
            backgroundSize: gridSize + 'px ' + gridSize + 'px',
          }"
        ></div>
        <!-- Ambient color tint — scoped inside scene-bg so it never touches token lights -->
        <div class="ambient-overlay" :style="ambientOverlayStyle" />
      </div>

      <!-- Global light — directional darkness gradient -->
      <div v-if="globalLightEnabled" class="global-light-overlay" :style="globalLightStyle" />

      <!-- Global light — color tint (light color cast over whole scene) -->
      <div v-if="globalLightEnabled && globalLightTintStyle" class="global-light-tint" :style="globalLightTintStyle" />

      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  mapUrl: string;
  mapWidth: number;
  mapHeight: number;
  gridSize: number;
  stageStyle: Record<string, string>;
  hideBg?: boolean; // true = Pixi renders background (image + grid + ambient)
  // Global light
  globalLightEnabled?: boolean;
  globalLightIntensity?: number; // 0..1
  globalLightColor?: string; // hex
  globalLightAngle?: number; // deg
  // Ambiance
  ambientColor?: string; // hex
  ambientBrightness?: number; // 0..2
  ambientSaturation?: number; // 0..2
}>();
defineEmits(['wheel', 'pointerdown', 'pointermove', 'pointerup', 'drop', 'click', 'dblclick', 'contextmenu']);

// Brightness/saturation filter applied only to the background layer (map image + grid)
const bgFilterStyle = computed(() => {
  const brightness = Math.max(0, props.ambientBrightness ?? 1);
  const saturation = Math.max(0, props.ambientSaturation ?? 1);
  return {
    filter: `brightness(${brightness}) saturate(${saturation})`,
    transition: 'filter 180ms ease',
  } as Record<string, string>;
});

// Darkness overlay via directional gradient
const globalLightStyle = computed(() => {
  const intensity = Math.min(Math.max(props.globalLightIntensity ?? 1, 0), 1);
  const angle = (props.globalLightAngle ?? 45) % 360;
  const maxDark = Math.min(1 - intensity, 0.9);
  const midDark = Math.max(maxDark * 0.7, 0);
  const hex = props.globalLightColor ?? '#000000';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const start = `rgba(${r},${g},${b},${maxDark.toFixed(3)})`;
  const mid = `rgba(${r},${g},${b},${midDark.toFixed(3)})`;
  const end = 'rgba(0,0,0,0)';
  return {
    backgroundImage: `linear-gradient(${angle}deg, ${start} 0%, ${mid} 60%, ${end} 100%)`,
    opacity: '1',
  } as Record<string, string>;
});

// Global light — color tint (soft-light: natural color warmth without washing out)
const globalLightTintStyle = computed(() => {
  const hex = props.globalLightColor ?? '#ffffff';
  if (hex === '#ffffff' || hex === '#FFFFFF') return null;
  const intensity = Math.min(Math.max(props.globalLightIntensity ?? 1, 0), 1);
  // Base opacity ensures tint visible even at high intensity; scales slightly with intensity
  const alpha = (0.12 + intensity * 0.18).toFixed(3); // 0.12 min → 0.30 max
  return {
    backgroundColor: hex,
    opacity: alpha,
  } as Record<string, string>;
});

// Ambient color overlay with blend
const ambientOverlayStyle = computed(() => {
  const color = props.ambientColor ?? '#ffffff';
  if (color === '#ffffff' || color === '#FFFFFF') return { opacity: '0' } as Record<string, string>;
  return {
    backgroundColor: color,
    opacity: '0.12',
  } as Record<string, string>;
});
</script>

<style scoped>
.map-viewport,
.map-stage {
  /* Reduce scroll/overscroll interactions to avoid wheel being scroll-blocking */
  overscroll-behavior: contain;
  touch-action: none;
}

.map-stage {
  position: relative;
  z-index: 10;
}

.scene-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.global-light-overlay,
.global-light-tint,
.ambient-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.global-light-tint {
  mix-blend-mode: soft-light;
}

.ambient-overlay {
  mix-blend-mode: multiply;
}
</style>
