<script setup lang="ts">
import { t as tr } from 'src/plugin/i18n'
import { injectSheet } from './sheetContext'
import { useResource } from './useResource'

/** Gauges on one line (panel). */
const { st, sheet, canEdit } = injectSheet()
const { resourceStyle, adjustPv, adjustMana } = useResource()
</script>

<template>
  <div class="res-compact q-mb-sm">
    <div class="res-compact-item">
      <q-icon name="favorite" color="negative" size="12px" />
      <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resLess', { res: st('res.hp') })" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
      <span class="res-compact-val">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resMore', { res: st('res.hp') })" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
    </div>
    <div v-if="sheet.talent" class="res-compact-item">
      <q-icon :name="resourceStyle.icon" size="12px" :style="{ color: resourceStyle.main }" />
      <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resLess', { res: resourceStyle.label })" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
      <span class="res-compact-val" :style="{ color: resourceStyle.text }">{{ sheet.manaCurrent }}/{{ sheet.manaMax }}</span>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resMore', { res: resourceStyle.label })" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* ── Resources compact ── */
.res-compact { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 4px 2px; }
.res-compact-item { display: flex; align-items: center; gap: 3px; }
.res-compact-val { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); min-width: 32px; text-align: center; }
</style>
