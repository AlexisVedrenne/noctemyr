<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useArmor } from './useArmor'

/** Armor worn and Shield. */
const { s, st, canEdit, patch } = injectSheet()
const { acFormula, armorOptions, setArmor, armorWarnings } = useArmor()
</script>

<template>
  <div class="p5-rule"><span>{{ st('equipment') }}</span></div>
  <div class="p5-equip">
    <template v-if="canEdit">
      <div class="p5-equip-armor">
        <q-select :model-value="s.armorKey" :options="armorOptions" emit-value map-options dense outlined :label="st('armorLabel')" @update:model-value="setArmor($event)">
        <template #option="scope">
          <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label v-if="scope.opt.caption" caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
        </template>
      </q-select>
      </div>
      <q-toggle :model-value="s.shield" :label="st('shieldWith')" class="p5-equip-shield" @update:model-value="patch({ shield: $event })" />
    </template>
    <p v-else class="p5-equip-ro">
      {{ s.armorKey ? st(`armors.${s.armorKey}`) : st('noArmor') }}<template v-if="s.shield"> · {{ st('shieldName') }}</template>
    </p>
    <p class="p5-equip-ac"><q-icon name="mdi-shield-half-full" /> {{ st('ac') }} <b class="p5-num">{{ s.ac }}</b> — {{ acFormula }}</p>
    <ul v-if="armorWarnings.length" class="p5-warn">
      <li v-for="w in armorWarnings" :key="w"><q-icon name="mdi-alert-outline" />{{ w }}</li>
    </ul>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>

<style scoped>
.p5-equip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-equip-armor { flex: 1 1 220px; min-width: 0; }
.p5-equip-ro { margin: 0; font-weight: 600; }
.p5-equip-ac { flex-basis: 100%; margin: 0; font-size: 0.78rem; color: var(--ink-2); display: flex; align-items: center; gap: 4px; }
.p5-equip-ac b { font-size: 1.05rem; color: var(--ink); font-weight: 400; }
.p5-warn { flex-basis: 100%; list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.p5-warn li { display: flex; align-items: flex-start; gap: 5px; font-size: 0.74rem; color: var(--bad); }
.p5-equip :deep(.q-field__native), .p5-equip :deep(.q-field__label), .p5-equip :deep(.q-toggle__label) { color: var(--ink); }
.p5-equip :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }
</style>
