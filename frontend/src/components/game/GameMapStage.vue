<template>
  <div class="map-viewport">
    <div
      class="map-stage"
      :style="computedStageStyle"
      @wheel.passive="$emit('wheel', $event)"
      @mousedown="$emit('pointerdown', $event)"
      @mousemove="$emit('pointermove', $event)"
      @mouseup="$emit('pointerup', $event)"
      @mouseleave="$emit('pointerup', $event)"
      @dragover.prevent
      @drop="$emit('drop', $event)"
    >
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

      <slot />

      <!-- Global light (directional darkness gradient) -->
      <div v-if="globalLightEnabled" class="global-light-overlay" :style="globalLightStyle" />

      <!-- Ambient color tint overlay -->
      <div class="ambient-overlay" :style="ambientOverlayStyle" />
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
defineEmits(['wheel', 'pointerdown', 'pointermove', 'pointerup', 'drop']);

// Merge incoming stageStyle with ambiance filters
const computedStageStyle = computed(() => {
  const brightness = Math.max(0, props.ambientBrightness ?? 1);
  const saturation = Math.max(0, props.ambientSaturation ?? 1);
  const base: Record<string, string> = {
    ...props.stageStyle,
    filter: `brightness(${brightness}) saturate(${saturation})`,
    transition: 'filter 180ms ease',
  };
  return base;
});

// Darkness overlay via directional gradient
const globalLightStyle = computed(() => {
  const intensity = Math.min(Math.max(props.globalLightIntensity ?? 1, 0), 1);
  const angle = (props.globalLightAngle ?? 45) % 360;
  // Darkness amount decreases with intensity
  const maxDark = Math.min(1 - intensity, 0.9);
  const midDark = Math.max(maxDark * 0.7, 0);
  const start = `rgba(0,0,0,${maxDark.toFixed(3)})`;
  const mid = `rgba(0,0,0,${midDark.toFixed(3)})`;
  const end = 'rgba(0,0,0,0)';
  return {
    backgroundImage: `linear-gradient(${angle}deg, ${start} 0%, ${mid} 60%, ${end} 100%)`,
    opacity: '1',
  } as Record<string, string>;
});

// Ambient color overlay with blend; opacity follows saturation lightly
const ambientOverlayStyle = computed(() => {
  const color = props.ambientColor ?? '#ffffff00';
  const sat = Math.max(0, props.ambientSaturation ?? 1);
  const alpha = Math.min(sat * 0.15, 0.35);
  return {
    backgroundColor: color,
    opacity: String(alpha),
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

.ambient-overlay {
  mix-blend-mode: color;
}
</style>
