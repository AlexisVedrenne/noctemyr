<template>
  <div class="light-layer">
    <div
      v-for="t in lightTokens"
      :key="`light-${t.id}`"
      class="light-glow"
      :class="lightAnimClass(t)"
      :style="lightStyle(t)"
    />
    <template v-if="fogEnabled">
      <div
        v-for="t in visionTintTokens"
        :key="`tint-${t.id}`"
        class="vision-tint"
        :style="visionTintStyle(t)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

const PPM = 50;

const props = defineProps<{
  tokens: TokenDto[];
  viewerTokens: TokenDto[];
  gridSize: number;
  fogEnabled: boolean;
  visibleTokenIds: Set<string>;
}>();

const lightTokens = computed(() =>
  props.tokens.filter(
    (t) =>
      t.character?.lightEnabled &&
      (t.character.lightRangeMeters ?? 0) > 0 &&
      props.visibleTokenIds.has(t.id),
  ),
);

const visionTintTokens = computed(() =>
  props.viewerTokens.filter(
    (t) =>
      t.character?.visionEnabled &&
      (t.character.visionRangeMeters ?? 0) > 0 &&
      t.character.visionMode &&
      t.character.visionMode !== 'basic',
  ),
);

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16) || 255,
    g: parseInt(clean.substring(2, 4), 16) || 200,
    b: parseInt(clean.substring(4, 6), 16) || 100,
  };
}

function lightStyle(t: TokenDto): Record<string, string> {
  const half = props.gridSize / 2;
  const range = (t.character.lightRangeMeters ?? 0) * PPM;
  const attenuation = t.character.lightAttenuationMeters ?? 0;
  const intensity = t.character.lightIntensity ?? 1;
  const colorHex = t.character.lightColorHex ?? '#ffc864';
  const { r, g, b } = hexToRgb(colorHex);

  const brightPct = range > 0 ? Math.max(0, ((range - attenuation * PPM) / range) * 100) : 0;
  const alpha = Math.min(1, intensity * 0.55);

  return {
    position: 'absolute',
    left: `${t.positionX + half - range}px`,
    top: `${t.positionY + half - range}px`,
    width: `${range * 2}px`,
    height: `${range * 2}px`,
    borderRadius: '50%',
    background: `radial-gradient(circle, rgba(${r},${g},${b},${alpha}) 0%, rgba(${r},${g},${b},${alpha}) ${brightPct}%, rgba(${r},${g},${b},0) 100%)`,
    mixBlendMode: 'screen',
    pointerEvents: 'none',
  };
}

const TINT_COLORS: Record<string, string> = {
  darkvision: 'rgba(60,80,140,0.35)',
  blindsight: 'rgba(120,50,180,0.30)',
  truesight: 'rgba(200,170,50,0.25)',
};

function visionTintStyle(t: TokenDto): Record<string, string> {
  const half = props.gridSize / 2;
  const range = (t.character.visionRangeMeters ?? 0) * PPM;
  const mode = t.character.visionMode ?? 'basic';
  const color = TINT_COLORS[mode] ?? 'transparent';

  return {
    position: 'absolute',
    left: `${t.positionX + half - range}px`,
    top: `${t.positionY + half - range}px`,
    width: `${range * 2}px`,
    height: `${range * 2}px`,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${color} 0%, ${color} 70%, transparent 100%)`,
    pointerEvents: 'none',
  };
}

function lightAnimClass(t: TokenDto): string {
  switch (t.character.lightAnimation) {
    case 'torch':
      return 'anim-torch';
    case 'pulse':
      return 'anim-pulse';
    default:
      return '';
  }
}
</script>

<style scoped>
.light-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 55;
}

.light-glow,
.vision-tint {
  position: absolute;
}

@keyframes torch-flicker {
  0%   { opacity: 1;    transform: scale(1); }
  20%  { opacity: 0.92; transform: scale(0.98); }
  40%  { opacity: 1;    transform: scale(1.01); }
  60%  { opacity: 0.88; transform: scale(0.97); }
  80%  { opacity: 0.96; transform: scale(1.02); }
  100% { opacity: 0.90; transform: scale(0.99); }
}

@keyframes light-pulse {
  0%   { transform: scale(1);    opacity: 1; }
  50%  { transform: scale(1.15); opacity: 0.7; }
  100% { transform: scale(1);    opacity: 1; }
}

.anim-torch {
  animation: torch-flicker 0.15s infinite alternate;
  transform-origin: center;
}

.anim-pulse {
  animation: light-pulse 2s ease-in-out infinite;
  transform-origin: center;
}
</style>
