<template>
  <!-- Combat marks on the map: current turn (gold ring + crown), target (red sight corners) -->
  <template v-if="combatStore.hasActiveSession">
    <div
      v-for="overlay in combatTokenOverlays"
      :key="'combat-' + overlay.key"
      class="cbo"
      :class="{ 'cbo--still': reduced }"
      :style="{
        left: overlay.screenX + 'px',
        top: overlay.screenY + 'px',
        width: overlay.widthPx + 'px',
        height: overlay.heightPx + 'px',
      }"
    >
      <template v-if="overlay.isActive">
        <span class="cbo-ring" />
        <q-icon name="mdi-crown" class="cbo-crown" />
      </template>
      <span v-if="overlay.isTarget" class="cbo-aim">
        <i class="cbo-c cbo-c--tl" /><i class="cbo-c cbo-c--tr" /><i class="cbo-c cbo-c--bl" /><i class="cbo-c cbo-c--br" />
      </span>
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CombatStore } from 'src/stores/combat';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

// Screen-space marks drawn over combat participants' tokens (active turn, target).
// Above the canvas: only opacity / transform move (no animated blur, direction § 4).
const props = defineProps<{
  tokens: TokenDto[];
  /** Tokens this user sees: a frame on a hidden token would give its place away. */
  visibleTokenIds: Set<string>;
  pan: { x: number; y: number };
  scale: number;
  gridSize: number;
}>();

const combatStore = CombatStore();
const { reduced } = useReducedMotion();

const combatTokenOverlays = computed(() => {
  if (!combatStore.hasActiveSession || !combatStore.session) return [];
  return combatStore.orderedParticipants
    .map((p, idx) => {
      if (!p.tokenId) return null;
      const isActive = idx === (combatStore.session?.currentTurnIndex ?? -1);
      const isTarget = p.id === combatStore.targetParticipantId;
      if (!isActive && !isTarget) return null;
      const token = props.tokens.find((t) => t.id === p.tokenId);
      if (!token || !props.visibleTokenIds.has(token.id)) return null;
      const wCells = token.character.tokenWidthCells ?? 1;
      const hCells = token.character.tokenHeightCells ?? 1;
      return {
        key: p.id,
        screenX: props.pan.x + token.positionX * props.scale,
        screenY: props.pan.y + token.positionY * props.scale,
        widthPx: wCells * props.gridSize * props.scale,
        heightPx: hCells * props.gridSize * props.scale,
        isActive,
        isTarget,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
});
</script>

<style scoped>
.cbo {
  position: absolute;
  pointer-events: none;
  box-sizing: border-box;
  z-index: 80;
}

/* Current turn: gold ring with a fixed glow; a second, brighter ring breathes in opacity */
.cbo-ring {
  position: absolute;
  inset: -3px;
  border: 2px solid #FDC800;
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(253, 200, 0, 0.45);
}
.cbo-ring::after {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  box-shadow: 0 0 18px 2px rgba(253, 200, 0, 0.7);
  opacity: 0;
  animation: cbo-breathe 1.8s ease-in-out infinite;
}
.cbo-crown {
  position: absolute;
  top: -20px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 18px;
  color: #FDC800;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9));
}

/* Target: four red corners, like a sight, slowly closing in */
.cbo-aim { position: absolute; inset: -7px; animation: cbo-aim 1.4s ease-in-out infinite alternate; }
.cbo-c { position: absolute; width: 28%; height: 28%; max-width: 22px; max-height: 22px; border: 0 solid #F87171; filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.9)); }
.cbo-c--tl { top: 0; left: 0; border-top-width: 3px; border-left-width: 3px; border-top-left-radius: 4px; }
.cbo-c--tr { top: 0; right: 0; border-top-width: 3px; border-right-width: 3px; border-top-right-radius: 4px; }
.cbo-c--bl { bottom: 0; left: 0; border-bottom-width: 3px; border-left-width: 3px; border-bottom-left-radius: 4px; }
.cbo-c--br { bottom: 0; right: 0; border-bottom-width: 3px; border-right-width: 3px; border-bottom-right-radius: 4px; }

@keyframes cbo-breathe { 50% { opacity: 1; } }
@keyframes cbo-aim { from { transform: scale(1.08); } to { transform: scale(0.98); } }

/* Reduced motion: fixed marks */
.cbo--still .cbo-ring::after { animation: none; opacity: 0.5; }
.cbo--still .cbo-aim { animation: none; }
</style>
