<template>
  <div v-if="isMyTurn" class="turn-banner">
    <q-icon name="mdi-crown" size="16px" />
    <span>{{ t('game.characterSheet.turnBanner') }}</span>
  </div>

  <template v-if="inCombat">
    <div v-if="target" class="target-strip">
      <q-icon name="mdi-target" size="16px" class="target-icon" />
      <span class="col ellipsis target-name">{{ target.name }}</span>
      <span v-if="target.defense !== undefined" class="target-def">{{ t('game.characterSheet.defLabel') }} {{ target.defense }}</span>
      <q-btn flat round dense size="sm" icon="mdi-close" class="target-clear" :aria-label="t('common.close')" @click="combatStore.setTarget(null)" />
    </div>
    <div v-else class="target-empty">
      <q-icon name="mdi-target-variant" size="15px" />
      <span>{{ t('game.characterSheet.noTarget') }}</span>
    </div>
  </template>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { CombatStore } from 'src/stores/combat';
import type { CombatTarget } from 'src/game-systems/combatTypes';

/** "Your turn" banner and current combat target, above the sheet. */
defineProps<{ inCombat: boolean; isMyTurn: boolean; target: CombatTarget | null }>();
const { t } = useI18n();
const combatStore = CombatStore();
</script>

<style scoped>
/* "Your turn" and the current target, between the head and the tabs */
.turn-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #FDC800;
  color: #111827;
  font-family: 'New Rocker', Georgia, serif;
  font-size: 1rem;
}
.target-strip,
.target-empty {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.8125rem;
}
.target-strip { background: rgba(248, 113, 113, 0.08); }
.target-icon { color: #F87171; }
.target-name { color: #F3F5FA; }
.target-empty { color: #AEB9D3; }
.target-def {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid rgba(248, 113, 113, 0.4);
  color: #FCA5A5;
  font-size: 0.6875rem;
  white-space: nowrap;
}
.target-clear { color: #AEB9D3 !important; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
