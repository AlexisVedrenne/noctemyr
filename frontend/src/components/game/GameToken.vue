<template>
  <div
    class="game-token"
    :class="{ selected }"
    @click.stop="onClick"
    @mousedown.stop="onMouseDown"
    @contextmenu.prevent.stop="onContextMenu"
  >
    <!-- Aura layer (behind token) -->
    <div
      v-if="dominantAura"
      class="token-aura"
      :class="`anim-${dominantAura.animationType}-${dominantAura.animationSpeed}`"
      :style="auraStyle"
    />

    <div class="token-box" :class="ringAnimClass" :style="boxStyle">
      <q-img v-if="imageUrl" :src="imageUrl" class="token-img" fit="cover" />
      <div v-else class="token-placeholder">{{ initial }}</div>
    </div>

    <!-- Condition badges (bottom-left, max 4) -->
    <div v-if="visibleBadges.length" class="condition-badges">
      <span
        v-for="cond in visibleBadges"
        :key="cond.conditionDefinitionId"
        class="condition-badge"
        :style="{ background: cond.conditionDefinition.color + '33', borderColor: cond.conditionDefinition.color }"
      >
        <q-icon :name="cond.conditionDefinition.iconMdi" :style="{ color: cond.conditionDefinition.color }" size="10px" />
      </span>
    </div>

    <p v-if="name" class="token-label">
      {{ name }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';

const props = defineProps<{
  gridSize: number;
  padding?: number;
  sizeRatio?: number;
  widthCells?: number;
  heightCells?: number;
  opacity?: number;
  name: string;
  imageUrl?: string | null;
  selected?: boolean;
  conditions?: TokenConditionDto[];
}>();

const emit = defineEmits<{
  (e: 'select'): void;
  (e: 'dragStart', ev: MouseEvent): void;
  (e: 'contextmenu', ev: MouseEvent): void;
}>();

const pad = computed(() => props.padding ?? 2);
const ratio = computed(() => (props.sizeRatio && props.sizeRatio > 0 ? props.sizeRatio : 1));
const wCells = computed(() => (props.widthCells && props.widthCells > 0 ? props.widthCells : 1));
const hCells = computed(() => (props.heightCells && props.heightCells > 0 ? props.heightCells : 1));

const widthPx = computed(() => props.gridSize * wCells.value * ratio.value - pad.value * 2);
const heightPx = computed(() => props.gridSize * hCells.value * ratio.value - pad.value * 2);

const activeConds = computed(() => props.conditions ?? []);

const dominantAura = computed(() =>
  activeConds.value.find((c) => c.conditionDefinition?.showAura)?.conditionDefinition ?? null,
);

const dominantRing = computed(() =>
  activeConds.value.find((c) => c.conditionDefinition?.animationType !== 'none')
    ?.conditionDefinition ?? null,
);

const AURA_OFFSETS = { small: 14, medium: 28, large: 48 } as const;

const auraStyle = computed(() => {
  const aura = dominantAura.value;
  if (!aura) return {};
  const offset = AURA_OFFSETS[aura.auraSize as keyof typeof AURA_OFFSETS] ?? 28;
  return {
    '--aura-color': aura.color,
    width: (widthPx.value + offset) + 'px',
    height: (heightPx.value + offset) + 'px',
  };
});

const ringAnimClass = computed(() => {
  const r = dominantRing.value;
  if (!r) return '';
  return `ring-anim-${r.animationType}-${r.animationSpeed}`;
});

const visibleBadges = computed(() => activeConds.value.slice(0, 4));

const boxStyle = computed(() => {
  const r = dominantRing.value;
  return {
    width: widthPx.value + 'px',
    height: heightPx.value + 'px',
    opacity: typeof props.opacity === 'number' ? Math.max(0, Math.min(1, props.opacity)) : 1,
    '--ring-color': r?.color ?? 'transparent',
    // box-shadow géré par l'animation CSS via ring-anim-* class
  };
});

const initial = computed(() => (props.name?.trim()?.charAt(0) || 'T').toUpperCase());

function onClick() { emit('select'); }
function onMouseDown(e: MouseEvent) { emit('dragStart', e); }
function onContextMenu(e: MouseEvent) { emit('contextmenu', e); }
</script>

<style scoped>
.game-token {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 1;
}
.token-box {
  box-sizing: content-box;
  position: relative;
}
.token-img,
.token-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 4px;
  overflow: hidden;
}
.token-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-weight: 600;
}
.token-label {
  margin-top: 4px;
  text-align: center;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 3px;
  font-size: 0.75rem;
  padding: 0 6px;
  white-space: nowrap;
  max-width: none;
  position: relative;
  left: 50%;
  transform: translateX(-50%);
}
.selected .token-box {
  outline: 3px solid #8b5cf6;
  outline-offset: 0;
  border-radius: 6px;
}

/* Aura — taille gérée en JS via inline style */
.token-aura {
  position: absolute;
  border-radius: 50%;
  background: radial-gradient(circle, var(--aura-color) 0%, transparent 70%);
  opacity: 0.5;
  pointer-events: none;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 0;
}

/* Badges */
.condition-badges {
  position: absolute;
  bottom: -2px;
  left: -2px;
  display: flex;
  gap: 2px;
  z-index: 3;
  pointer-events: none;
}
.condition-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 3px;
  border: 1px solid;
}

/* ── Aura keyframes ── */
@keyframes kf-pulse {
  0%, 100% { opacity: 0.5; transform: translate(-50%, -50%) scale(1); }
  50%       { opacity: 0.8; transform: translate(-50%, -50%) scale(1.12); }
}
@keyframes kf-glow {
  0%, 100% { opacity: 0.25; }
  50%       { opacity: 0.7; }
}
@keyframes kf-shake {
  0%, 100% { transform: translate(-50%, -50%) rotate(0deg); }
  25%       { transform: translate(-50%, -50%) rotate(-4deg); }
  75%       { transform: translate(-50%, -50%) rotate(4deg); }
}
@keyframes kf-flash {
  0%, 49% { opacity: 0.5; }
  50%, 100% { opacity: 0; }
}
@keyframes kf-rotate {
  from { transform: translate(-50%, -50%) rotate(0deg); }
  to   { transform: translate(-50%, -50%) rotate(360deg); }
}

/* ── Ring (box-shadow) keyframes ── */
@keyframes kf-ring-pulse {
  0%, 100% { box-shadow: 0 0 0 2px var(--ring-color), 0 0 4px 2px var(--ring-color); }
  50%       { box-shadow: 0 0 0 2px var(--ring-color), 0 0 16px 6px var(--ring-color); }
}
@keyframes kf-ring-glow {
  0%, 100% { box-shadow: 0 0 0 2px var(--ring-color), 0 0 3px 1px var(--ring-color); }
  50%       { box-shadow: 0 0 0 2px var(--ring-color), 0 0 18px 7px var(--ring-color); }
}
@keyframes kf-ring-flash {
  0%, 49% { box-shadow: 0 0 0 2px var(--ring-color), 0 0 10px 4px var(--ring-color); }
  50%, 100% { box-shadow: none; }
}

/* Aura animation classes */
.anim-pulse-slow   { animation: kf-pulse 3s ease-in-out infinite; }
.anim-pulse-normal { animation: kf-pulse 1.8s ease-in-out infinite; }
.anim-pulse-fast   { animation: kf-pulse 0.9s ease-in-out infinite; }
.anim-glow-slow    { animation: kf-glow 3s ease-in-out infinite; }
.anim-glow-normal  { animation: kf-glow 1.8s ease-in-out infinite; }
.anim-glow-fast    { animation: kf-glow 0.9s ease-in-out infinite; }
.anim-shake-slow   { animation: kf-shake 1.5s ease-in-out infinite; }
.anim-shake-normal { animation: kf-shake 0.8s ease-in-out infinite; }
.anim-shake-fast   { animation: kf-shake 0.4s ease-in-out infinite; }
.anim-flash-slow   { animation: kf-flash 2s step-end infinite; }
.anim-flash-normal { animation: kf-flash 1s step-end infinite; }
.anim-flash-fast   { animation: kf-flash 0.5s step-end infinite; }
.anim-rotate-slow  { animation: kf-rotate 4s linear infinite; }
.anim-rotate-normal{ animation: kf-rotate 2s linear infinite; }
.anim-rotate-fast  { animation: kf-rotate 1s linear infinite; }

/* Ring animation classes (sur token-box) */
.ring-anim-pulse-slow   { animation: kf-ring-pulse 3s ease-in-out infinite; }
.ring-anim-pulse-normal { animation: kf-ring-pulse 1.8s ease-in-out infinite; }
.ring-anim-pulse-fast   { animation: kf-ring-pulse 0.9s ease-in-out infinite; }
.ring-anim-glow-slow    { animation: kf-ring-glow 3s ease-in-out infinite; }
.ring-anim-glow-normal  { animation: kf-ring-glow 1.8s ease-in-out infinite; }
.ring-anim-glow-fast    { animation: kf-ring-glow 0.9s ease-in-out infinite; }
.ring-anim-shake-slow,
.ring-anim-shake-normal,
.ring-anim-shake-fast   { animation: kf-ring-pulse 1.2s ease-in-out infinite; }
.ring-anim-flash-slow   { animation: kf-ring-flash 2s step-end infinite; }
.ring-anim-flash-normal { animation: kf-ring-flash 1s step-end infinite; }
.ring-anim-flash-fast   { animation: kf-ring-flash 0.5s step-end infinite; }
.ring-anim-rotate-slow,
.ring-anim-rotate-normal,
.ring-anim-rotate-fast  { animation: kf-ring-glow 2s ease-in-out infinite; }
</style>
