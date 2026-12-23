<script setup lang="ts">
import { computed } from 'vue'
import { ARMORS, WEAPONS, type StatKey } from '../types'
import { injectSheet } from './sheetContext'

/** Defense, weapon, armor; what the stats do not allow yet is greyed out. */
const { st, sheet, canEdit, patchField } = injectSheet()

function meetsReqs(reqs: Partial<Record<StatKey, number>> | undefined): boolean {
  if (!reqs) return true
  return (Object.entries(reqs) as [StatKey, number][]).every(([s, n]) => sheet.value[s] >= n)
}
function reqLabel(reqs: Partial<Record<StatKey, number>> | undefined): string {
  if (!reqs) return ''
  return ' [' + (Object.entries(reqs) as [StatKey, number][]).map(([s, n]) => st('requires', { stat: st(`stats.${s}`), n })).join(', ') + ']'
}
const weaponOptions = computed(() =>
  Object.entries(WEAPONS).map(([k, v]) => {
    const ok = meetsReqs(v.requires)
    return { label: `${st(`weapons.${k}`)} (${v.dice})${ok ? '' : reqLabel(v.requires)}`, value: k, disable: !ok }
  })
)
const armorOptions = computed(() =>
  Object.entries(ARMORS).map(([k, v]) => {
    const ok = meetsReqs(v.requires)
    return { label: `${st('armorOption', { name: st(`armors.${k}`), def: v.defBonus })}${ok ? '' : reqLabel(v.requires)}`, value: k, disable: !ok }
  })
)
</script>

<template>
  <div class="section-label">{{ st('section.gear') }}</div>
  <div class="equip-grid q-mb-sm">
    <div class="defense-badge">
      <q-icon name="shield" size="12px" /><span class="defense-val">{{ sheet.defense }}</span><span class="defense-sub">{{ st('def') }}</span>
    </div>
    <div class="equip-right">
      <div>
        <q-select v-if="canEdit" :model-value="sheet.weapon" :options="weaponOptions" :label="st('weapon')" dense outlined dark color="primary" emit-value map-options clearable class="sheet-input" @update:model-value="patchField('weapon', $event)" />
        <div v-else class="equip-chip">
          <q-icon name="mdi-sword" size="12px" color="grey-6" />
          <span class="equip-chip-name">{{ sheet.weapon ? st(`weapons.${sheet.weapon}`) : '—' }}</span>
          <span v-if="sheet.weapon" class="equip-chip-dice">{{ WEAPONS[sheet.weapon].dice }}</span>
        </div>
      </div>
      <div>
        <q-select v-if="canEdit" :model-value="sheet.armor" :options="armorOptions" :label="st('armor')" dense outlined dark color="primary" emit-value map-options clearable class="sheet-input" @update:model-value="patchField('armor', $event)" />
        <div v-else class="equip-chip">
          <q-icon name="mdi-shield-half-full" size="12px" color="grey-6" />
          <span class="equip-chip-name">{{ sheet.armor ? st(`armors.${sheet.armor}`) : '—' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* ── Equipment ── */
.equip-grid { display: flex; align-items: flex-start; gap: 8px; }
.equip-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.defense-badge { display: flex; flex-direction: column; align-items: center; justify-content: center; background: color-mix(in srgb, var(--sh-accent) 8%, transparent); border: 1px solid color-mix(in srgb, var(--sh-accent) 35%, transparent); border-radius: 8px; padding: 5px 8px; min-width: 46px; color: var(--sh-accent); flex-shrink: 0; }
.defense-val { font-size: 1.15rem; font-weight: 700; line-height: 1; margin: 2px 0; }
.defense-sub { font-size: 0.625rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); }
.equip-chip { display: flex; align-items: center; gap: 6px; padding: 5px 8px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 6px; min-height: 30px; }
.equip-chip-name { font-size: 0.8125rem; color: var(--sh-ink); flex: 1; }
.equip-chip-dice { font-size: 0.6875rem; font-weight: 700; color: rgba(251,191,36,0.75); background: rgba(251,191,36,0.08); padding: 1px 4px; border-radius: 3px; }
/* ── Fields (equipment): the sheet's surface and accent ── */
.sheet-input :deep(.q-field__control) { background: var(--sh-surface); border-radius: 4px; }
.sheet-input :deep(.q-field--outlined .q-field__control:before) { border-color: var(--sh-line); border-radius: 4px; }
.sheet-input :deep(.q-field--outlined:hover .q-field__control:before) { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); }
.sheet-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) { border-color: var(--sh-accent); border-radius: 4px; }
.sheet-input :deep(.q-field__label) { color: var(--sh-ink-muted); font-size: 12px; }
.sheet-input :deep(.q-field__native), .sheet-input :deep(.q-field__input) { color: var(--sh-ink); font-size: 13px; font-family: var(--sh-font); }
.sheet-input :deep(.q-select__dropdown-icon) { color: var(--sh-ink-muted); }
</style>
