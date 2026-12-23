<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useArmor } from './useArmor'

/** Armor Class in its shield; a click opens the armor, Shield and manual value. */
const { s, st, canEdit, patch } = injectSheet()
const { acFormula, armorOptions, setArmor, armorWarnings } = useArmor()
</script>

<template>
  <component :is="canEdit ? 'button' : 'div'" :type="canEdit ? 'button' : undefined" class="p5-shield dnd-ac" :aria-label="`${st('acLong')} ${s.ac}`">
    <svg viewBox="0 0 92 104" aria-hidden="true">
      <path d="M46 3 L88 15 V48 C88 76 68 92 46 101 C24 92 4 76 4 48 V15 Z" class="p5-seal-shape" stroke-width="3" />
      <path d="M46 11 L80 21 V48 C80 70 64 84 46 92 C28 84 12 70 12 48 V21 Z" fill="none" class="p5-seal-inner" stroke-width="1.5" />
    </svg>
    <span class="p5-in"><span class="p5-big p5-num dnd-ac-val">{{ s.ac }}</span><span class="p5-cap p5-cap-long">{{ st('acLong') }}</span><span class="p5-cap p5-cap-short">{{ st('ac') }}</span></span>
    <q-tooltip>{{ st('acLong') }} — {{ acFormula }}<template v-if="s.shield"> + 2</template></q-tooltip>
    <q-menu v-if="canEdit" class="sg-pop dnd-pop" anchor="bottom left" self="top left">
      <div class="dnd-pop-body">
        <q-btn-toggle :model-value="s.acMode" no-caps dense unelevated toggle-color="primary" :options="[{ value: 'unarmored', label: st('acComputed') }, { value: 'manual', label: st('acManual') }]" @update:model-value="patch({ acMode: $event })" />
        <q-input v-if="s.acMode === 'manual'" :model-value="s.acManual" type="number" dense outlined dark :label="st('acValue')" @change="patch({ acManual: Number($event) })" />
        <q-select :model-value="s.armorKey" :options="armorOptions" emit-value map-options dense outlined dark :label="st('armorLabel')" @update:model-value="setArmor($event)">
          <template #option="scope">
            <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label v-if="scope.opt.caption" caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
          </template>
        </q-select>
        <q-toggle :model-value="s.shield" :label="st('shield')" @update:model-value="patch({ shield: $event })" />
        <small v-for="w in armorWarnings" :key="w" class="dnd-hint">{{ w }}</small>
        <q-input :model-value="s.acBonus" type="number" dense outlined dark :label="st('acBonus')" @change="patch({ acBonus: Number($event) })" />
      </div>
    </q-menu>
  </component>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./forms.css"></style>

<style scoped>
.p5-cap-short { display: none; }
.p5-shield { position: relative; display: grid; place-items: center; border: 0; background: none; padding: 0; min-height: 96px; }
button.p5-shield { cursor: pointer; }
.p5-shield svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.p5-shield .p5-in { margin-top: -6px; }
button.p5-shield:hover .p5-seal-shape { stroke: var(--crimson); }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-shield { min-height: 72px; height: 72px; align-self: center; }
  .p5-cap-long { display: none; }
  .p5-cap-short { display: block; }
}
</style>
