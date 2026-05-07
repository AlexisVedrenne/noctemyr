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
  stageStyle: Record<string, string>;
  globalLightEnabled?: boolean;
  globalLightIntensity?: number;
  globalLightColor?: string;
  globalLightAngle?: number;
}>();
defineEmits(['wheel', 'pointerdown', 'pointermove', 'pointerup', 'drop', 'click', 'dblclick', 'contextmenu']);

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

.global-light-overlay,
.global-light-tint {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.global-light-tint {
  mix-blend-mode: soft-light;
}


</style>
