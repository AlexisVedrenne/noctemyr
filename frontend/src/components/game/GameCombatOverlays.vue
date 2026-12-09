<template>
  <!-- Combat token overlays -->
  <template v-if="combatStore.hasActiveSession">
    <div
      v-for="overlay in combatTokenOverlays"
      :key="'combat-' + overlay.key"
      class="combat-overlay"
      :class="{
        'combat-overlay--active': overlay.isActive,
        'combat-overlay--target': overlay.isTarget,
      }"
      :style="{
        left: overlay.screenX + 'px',
        top: overlay.screenY + 'px',
        width: overlay.widthPx + 'px',
        height: overlay.heightPx + 'px',
      }"
    >
      <q-icon
        v-if="overlay.isActive"
        name="mdi-crown"
        class="combat-crown"
      />
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CombatStore } from 'src/stores/combat';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

// Screen-space frames drawn over combat participants' tokens (active turn crown, target).
const props = defineProps<{
  tokens: TokenDto[];
  /** Tokens this user sees: a frame on a hidden token would give its place away. */
  visibleTokenIds: Set<string>;
  pan: { x: number; y: number };
  scale: number;
  gridSize: number;
}>();

const combatStore = CombatStore();

const combatTokenOverlays = computed(() => {
  if (!combatStore.hasActiveSession || !combatStore.session) return [];
  return combatStore.orderedParticipants
    .map((p, idx) => {
      if (!p.tokenId) return null;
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
        isActive: idx === (combatStore.session?.currentTurnIndex ?? -1),
        isTarget: p.id === combatStore.targetParticipantId,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
});
</script>

<style scoped lang="scss">
// ── Combat overlays ──────────────────────────────────────────────────
.combat-overlay {
  position: absolute;
  pointer-events: none;
  border-radius: 4px;
  box-sizing: border-box;
  z-index: 80;

  &--active {
    border: 2px solid rgba(201, 162, 39, 0.9);
    box-shadow: 0 0 12px rgba(201, 162, 39, 0.5), inset 0 0 8px rgba(201, 162, 39, 0.08);
    animation: combat-active-pulse 1.6s ease-in-out infinite;
  }

  &--target {
    border: 2px dashed rgba(239, 68, 68, 0.9);
    box-shadow: 0 0 10px rgba(239, 68, 68, 0.4);
    animation: combat-target-spin 3s linear infinite;
  }
}

.combat-crown {
  position: absolute;
  top: -18px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 16px;
  color: #f0c040;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.8));
}

@keyframes combat-active-pulse {
  0%, 100% { box-shadow: 0 0 12px rgba(201, 162, 39, 0.5), inset 0 0 8px rgba(201, 162, 39, 0.08); }
  50%       { box-shadow: 0 0 22px rgba(201, 162, 39, 0.8), inset 0 0 14px rgba(201, 162, 39, 0.15); }
}

@keyframes combat-target-spin {
  from { border-dash-offset: 0; }
  to   { border-dash-offset: -40px; }
}
</style>
