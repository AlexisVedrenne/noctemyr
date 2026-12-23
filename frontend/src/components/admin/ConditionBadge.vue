<template>
  <div class="cond-badge-wrap" :style="{ '--cond-color': color, '--cond-size': `${size}px` }" aria-hidden="true">
    <div v-if="showAura" class="cond-aura" :class="`cond-aura--${auraSize}`" />
    <div class="cond-badge" :class="playing ? [`anim-${animationType}`, `speed-${animationSpeed}`] : []">
      <q-icon :name="icon" :size="`${Math.round(size * 0.54)}px`" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

/**
 * A condition as the token shows it: badge in its colour, its aura, its
 * animation. The animation plays only while `live` (hover of a tile, the
 * window's preview) and never with "less motion".
 */
const props = withDefaults(defineProps<{
  icon: string;
  color: string;
  animationType: ConditionDefinitionDto['animationType'];
  animationSpeed: ConditionDefinitionDto['animationSpeed'];
  showAura: boolean;
  auraSize: ConditionDefinitionDto['auraSize'];
  live?: boolean;
  size?: number;
}>(), { live: false, size: 48 });

const { reduced } = useReducedMotion();
const playing = computed(() => props.live && !reduced.value && props.animationType !== 'none');
</script>

<style scoped>
.cond-badge-wrap {
  position: relative; flex-shrink: 0;
  width: calc(var(--cond-size) + 16px); height: calc(var(--cond-size) + 16px);
  display: grid; place-items: center;
}
.cond-aura {
  position: absolute; border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--cond-color) 40%, transparent) 0%, transparent 70%);
}
.cond-aura--small { inset: 2px; }
.cond-aura--medium { inset: -6px; }
.cond-aura--large { inset: -14px; }
.cond-badge {
  position: relative; width: var(--cond-size); height: var(--cond-size); border-radius: 50%;
  display: grid; place-items: center;
  border: 2px solid var(--cond-color); color: var(--cond-color);
  background: rgba(4, 8, 15, 0.85);
}

/* Same effects as the token (TokenSprite), in CSS: transform / opacity only. */
.speed-slow { --cond-speed: 2.4s; }
.speed-normal { --cond-speed: 1.4s; }
.speed-fast { --cond-speed: 0.7s; }
.anim-pulse { animation: cond-pulse var(--cond-speed) ease-in-out infinite; }
.anim-glow::after {
  content: ''; position: absolute; inset: -6px; border-radius: 50%;
  box-shadow: 0 0 14px 4px var(--cond-color); opacity: 0;
  animation: cond-glow var(--cond-speed) ease-in-out infinite;
}
.anim-shake { animation: cond-shake var(--cond-speed) ease-in-out infinite; }
.anim-flash { animation: cond-flash var(--cond-speed) steps(2, jump-none) infinite; }
.anim-rotate :deep(.q-icon) { animation: cond-rotate var(--cond-speed) linear infinite; }
@keyframes cond-pulse { 50% { transform: scale(1.12); } }
@keyframes cond-glow { 50% { opacity: 1; } }
@keyframes cond-shake { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
@keyframes cond-flash { 50% { opacity: 0.25; } }
@keyframes cond-rotate { to { transform: rotate(360deg); } }
</style>
