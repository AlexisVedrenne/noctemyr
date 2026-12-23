<script setup lang="ts">
import { computed } from 'vue'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { BACKGROUNDS, BACKGROUND_KEYS, CLASS_KEYS, SPECIES, SPECIES_KEYS } from '../data'
import { SPECIES_OPTIONS } from '../progression'
import { xpForNext } from '../rules'
import { useSrdTexts } from '../texts'
import { injectSheet } from './sheetContext'
import { useSheetFormat } from './useSheetFormat'

/** Class, level, species, background and XP, changed by hand. */
const open = defineModel<boolean>({ required: true })
const { s, st, patch } = injectSheet()
const { numberFormat } = useSheetFormat()
const { nameOf } = useSrdTexts()
const speciesOptionList = computed(() => (SPECIES_OPTIONS[s.value.speciesKey] ?? []).map((o) => ({ value: o, label: st(`speciesOpt.${s.value.speciesKey}.${o}`) })))
const subclassName = computed(() => nameOf(`${s.value.classKey}.subclassName`))
const classOptions = computed(() => CLASS_KEYS.map((k) => ({ value: k, label: st(`classes.${k}`) })))
const speciesOptions = computed(() => SPECIES_KEYS.map((k) => ({ value: k, label: st(`species.${k}`) })))
const backgroundOptions = computed(() => BACKGROUND_KEYS.map((k) => ({ value: k, label: st(`backgrounds.${k}`) })))
const backgroundInfo = computed(() => {
  const b = BACKGROUNDS[s.value.backgroundKey]
  return st('backgroundInfo', {
    feat: st(`feats.${b.feat}`), tool: st(`tools.${b.tool}`), abilities: b.abilities.map((a) => st(`abbr.${a}`)).join(', '),
  })
})
const nextXp = computed(() => xpForNext(s.value.level))
</script>

<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" aria-labelledby="p5-identity-title">
      <SeuilDialogHead :title="st('identityTitle')" icon="mdi-shield-account" title-id="p5-identity-title" @close="open = false" />
      <div class="seuil-dialog-body p5-identity">
        <q-select :model-value="s.classKey" :options="classOptions" emit-value map-options outlined dark :label="st('class')" @update:model-value="patch({ classKey: $event })" />
        <q-input :model-value="s.level" type="number" min="1" max="20" outlined dark :label="st('level')" @change="patch({ level: Math.min(20, Math.max(1, Number($event) || 1)) })" />
        <q-toggle v-if="s.level >= 3" :model-value="s.subclass" :label="st('subclassToggle', { name: subclassName })" @update:model-value="patch({ subclass: $event })" />
        <q-select :model-value="s.speciesKey" :options="speciesOptions" emit-value map-options outlined dark :label="st('speciesLabel')" @update:model-value="patch({ speciesKey: $event, speciesOption: null })" />
        <q-select v-if="speciesOptionList.length" :model-value="s.speciesOption" :options="speciesOptionList" emit-value map-options outlined dark :label="st(`speciesOpt.${s.speciesKey}.label`)" @update:model-value="patch({ speciesOption: $event })" />
        <q-btn-toggle v-if="SPECIES[s.speciesKey].sizes.length > 1" :model-value="s.size" no-caps unelevated toggle-color="primary" :options="SPECIES[s.speciesKey].sizes.map((z) => ({ value: z, label: st(`sizeNames.${z}`) }))" @update:model-value="patch({ size: $event })" />
        <q-select :model-value="s.backgroundKey" :options="backgroundOptions" emit-value map-options outlined dark :label="st('background')" @update:model-value="patch({ backgroundKey: $event })" />
        <p class="p5-identity-info">{{ backgroundInfo }}</p>
        <q-input :model-value="s.xp" type="number" min="0" outlined dark :label="st('xp')" :hint="nextXp == null ? st('xpMax') : st('xpNext', { n: numberFormat.format(nextXp) })" @change="patch({ xp: Math.max(0, Number($event) || 0) })" />
      </div>
      <div class="seuil-dialog-foot">
        <q-btn unelevated no-caps class="seuil-dialog-ok" :label="st('done')" @click="open = false" />
      </div>
    </div>
  </q-dialog>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* Identity window (night "Le Seuil" look, rendered in <body>) */
.p5-identity { display: flex; flex-direction: column; gap: 12px; }
.p5-identity-info { margin: -4px 0 0; font-size: 0.75rem; color: var(--sd-ink-muted, #aeb9d3); }
</style>
