<script setup lang="ts">
import { t as tr } from 'src/plugin/i18n'
import { injectSheet } from './sheetContext'
import { useResource } from './useResource'

/** Hit points and resource of the talent. */
const { st, sheet, canEdit, patchField } = injectSheet()
const { resourceStyle, hpPercent, manaPercent, adjustPv, adjustMana } = useResource()
</script>

<template>
  <div class="section-label">{{ st('section.resources') }}</div>
  <div class="q-mb-sm">
    <div class="resource-row q-mb-xs">
      <div class="resource-label"><q-icon name="favorite" color="negative" size="13px" /><span>{{ st('res.hp') }}</span></div>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resLess', { res: st('res.hp') })" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
      <div class="resource-track"><div class="resource-fill hp-fill" :style="{ width: `${hpPercent}%` }" /></div>
      <div class="resource-nums">
        <span class="res-current">{{ sheet.pvCurrent }}</span><span class="res-sep">/</span>
        <span class="res-max" :class="{ 'cursor-pointer': canEdit }">{{ sheet.pvMax }}
          <q-popup-edit v-if="canEdit" :model-value="sheet.pvMax" @save="(v: unknown) => patchField('pvMax', Number(v))" v-slot="scope">
            <q-input v-model.number="scope.value" type="number" min="1" max="999" dense autofocus outlined color="negative" :label="st('res.hpMax')" @keyup.enter="scope.set">
              <template #append><q-btn flat round dense icon="check" size="xs" color="negative" @click="scope.set" /></template>
            </q-input>
          </q-popup-edit>
        </span>
      </div>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resMore', { res: st('res.hp') })" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
    </div>
    <div v-if="sheet.talent" class="resource-row">
      <div class="resource-label" :style="{ color: resourceStyle.main + 'b3' }">
        <q-icon :name="resourceStyle.icon" size="13px" :style="{ color: resourceStyle.main }" />
        <span>{{ resourceStyle.label }}</span>
      </div>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resLess', { res: resourceStyle.label })" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
      <div class="resource-track">
        <div class="resource-fill" :style="{ width: `${manaPercent}%`, background: `linear-gradient(90deg,${resourceStyle.dark},${resourceStyle.main})`, boxShadow: `0 0 8px ${resourceStyle.main}59` }" />
      </div>
      <div class="resource-nums" :style="{ color: resourceStyle.text }">
        <span class="res-current">{{ sheet.manaCurrent }}</span><span class="res-sep">/</span>
        <span class="res-max">{{ sheet.manaMax }}</span>
      </div>
      <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resMore', { res: resourceStyle.label })" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* ── Resources full ── */
.resource-row { display: flex; align-items: center; gap: 5px; }
.resource-label { display: flex; align-items: center; gap: 3px; min-width: 52px; font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(255,100,100,0.6); }
.resource-track { flex: 1; height: 10px; background: var(--sh-line); border-radius: 5px; overflow: hidden; }
.resource-fill { height: 100%; border-radius: 5px; transition: width 300ms ease; }
.hp-fill { background: linear-gradient(90deg,#b91c1c,#ef4444); box-shadow: 0 0 8px rgba(239,68,68,0.35); }
.resource-nums { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); min-width: 38px; text-align: right; white-space: nowrap; }
.res-sep { color: var(--sh-ink-faint); margin: 0 1px; }
.res-max { color: var(--sh-ink-muted); font-weight: 400; font-size: 0.75rem; }
.mana-nums .res-max { color: rgba(196,181,253,0.45); }
</style>
