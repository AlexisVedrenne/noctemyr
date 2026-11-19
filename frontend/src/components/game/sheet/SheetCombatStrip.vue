<template>
  <div v-if="isMyTurn" class="turn-banner">
    <q-icon name="mdi-crown" size="14px" />
    <span>{{ t('game.characterSheet.turnBanner') }}</span>
  </div>

  <template v-if="inCombat">
    <div v-if="target" class="target-strip">
      <q-icon name="mdi-target" color="negative" size="14px" />
      <span class="col ellipsis text-caption" style="color: #EEF2FF">{{ target.name }}</span>
      <span v-if="target.defense !== undefined" class="target-def">{{ t('game.characterSheet.defLabel') }} {{ target.defense }}</span>
      <q-btn flat round dense size="xs" icon="close" color="grey-7" @click="combatStore.setTarget(null)" />
    </div>
    <div v-else class="target-empty">
      <q-icon name="mdi-target-variant" color="grey-8" size="13px" />
      <span class="text-caption" style="color: rgba(165, 180, 252, 0.45)">{{ t('game.characterSheet.noTarget') }}</span>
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
/* ═══ Combat banners ═══ */
.turn-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(251, 191, 36, 0.12);
  border-bottom: 1px solid rgba(251, 191, 36, 0.30);
  color: #FBBF24;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}
.target-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: rgba(239, 68, 68, 0.08);
  border-bottom: 1px solid rgba(239, 68, 68, 0.20);
  flex-shrink: 0;
}
.target-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.06);
  flex-shrink: 0;
}
.target-def {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.30);
  color: #fca5a5;
  white-space: nowrap;
  flex-shrink: 0;
}

/* ═══ Misc ═══ */
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
