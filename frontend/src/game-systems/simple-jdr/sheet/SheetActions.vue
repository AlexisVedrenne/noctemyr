<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useAttacks } from './useAttacks'

/** Target of the fight and attack buttons. */
const { st, inCombat, target } = injectSheet()
const { attackConfigs, damageBonus, resolving, resolveAttack } = useAttacks()
</script>

<template>
  <div>
    <div class="section-label">{{ inCombat ? st('section.combat') : st('section.actions') }}</div>
    <div v-if="inCombat && target" class="target-info q-mb-xs">
      <q-icon name="mdi-target" color="negative" size="13px" />
      <span class="text-caption text-grey-3">{{ st('vs', { name: target.name }) }}</span>
      <span class="target-def-chip">{{ st('targetDef', { def: target.defense ?? '?' }) }}</span>
      <span v-if="target.currentHp !== undefined" class="text-caption text-grey-5">{{ st('targetHp', { hp: target.currentHp, max: target.maxHp ?? '?' }) }}</span>
    </div>
    <div class="row q-col-gutter-xs">
      <div v-for="cfg in attackConfigs" :key="cfg.labelKey" :class="`col-${cfg.col}`">
        <q-btn unelevated dense no-caps size="sm" :class="`full-width atk-btn ${cfg.cssClass}`"
          :icon="cfg.icon" :label="st(`attack.${cfg.labelKey}`)" :loading="resolving" :data-shortcut="`attack.${cfg.labelKey}`" @click="resolveAttack(cfg)">
          <span v-if="damageBonus" class="atk-bonus">{{ st('rage.effect', { n: damageBonus }) }}</span>
        </q-btn>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* ── Combat ── */
.target-info { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.15); }
.target-def-chip { font-size: 0.6875rem; font-weight: 700; padding: 1px 5px; border-radius: 8px; background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.3); color: #fca5a5; }
/* ── Attack buttons ── */
.atk-btn { font-size: 0.75rem !important; letter-spacing: 0.03em; transition: background 0.15s !important; }
.atk-bonus { margin-left: 8px; padding: 0 6px; border-radius: 8px; font-size: 0.6875rem; font-weight: 700; background: rgba(0,0,0,0.35); color: #fed7aa; }
.atk-berserker { background: rgba(185,28,28,0.55) !important; color: #fca5a5 !important; border: 1px solid rgba(239,68,68,0.35) !important; }
.atk-berserker:hover { background: rgba(185,28,28,0.75) !important; }
.atk-range { background: rgba(180,83,9,0.5) !important; color: #fde68a !important; border: 1px solid rgba(245,158,11,0.35) !important; }
.atk-range:hover { background: rgba(180,83,9,0.7) !important; }
.atk-melee-sec { background: rgba(75,85,99,0.4) !important; color: #d1d5db !important; border: 1px solid rgba(156,163,175,0.2) !important; }
.atk-melee-sec:hover { background: rgba(75,85,99,0.6) !important; }
.atk-agile { background: rgba(14,116,144,0.45) !important; color: #a5f3fc !important; border: 1px solid rgba(6,182,212,0.3) !important; }
.atk-agile:hover { background: rgba(14,116,144,0.65) !important; }
.atk-mage-melee { background: rgba(55,48,163,0.3) !important; color: #c4b5fd !important; border: 1px solid rgba(139,92,246,0.3) !important; }
.atk-mage-melee:hover { background: rgba(55,48,163,0.5) !important; }
.atk-melee { background: rgba(127,29,29,0.5) !important; color: #fca5a5 !important; border: 1px solid rgba(239,68,68,0.3) !important; }
.atk-melee:hover { background: rgba(127,29,29,0.7) !important; }
</style>
