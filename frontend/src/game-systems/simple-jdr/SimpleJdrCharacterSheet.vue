<script setup lang="ts">
import { computed, watch } from 'vue'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import SheetActions from './sheet/SheetActions.vue'
import SheetCompact from './sheet/SheetCompact.vue'
import SheetGauges from './sheet/SheetGauges.vue'
import SheetGear from './sheet/SheetGear.vue'
import SheetMagic from './sheet/SheetMagic.vue'
import SheetRage from './sheet/SheetRage.vue'
import SheetStats from './sheet/SheetStats.vue'
import SheetTalent from './sheet/SheetTalent.vue'
import SheetTechniques from './sheet/SheetTechniques.vue'
import { provideSheet, type SimpleJdrSheetEmits, type SimpleJdrSheetProps } from './sheet/sheetContext'

/** Sheet of D20 Express; its parts are in `sheet/`. */
const props = defineProps<SimpleJdrSheetProps>()
const emit = defineEmits<SimpleJdrSheetEmits>()

const { sheet, isMage } = provideSheet(props, emit)

const sheetSummary = computed<SheetSummary>(() => {
  const resources: SheetSummary['resources'] = [
    { key: 'hp', current: sheet.value.pvCurrent, max: sheet.value.pvMax, color: 'hp' },
  ]
  if (sheet.value.talent && sheet.value.manaMax > 0) {
    resources.push({ key: 'resource', current: sheet.value.manaCurrent, max: sheet.value.manaMax, color: isMage.value ? 'mana' : 'vigueur' })
  }
  return { resources }
})
watch(sheetSummary, (s) => emit('summary', s), { immediate: true })
</script>

<template>
  <div class="sheet-root q-pa-xs">
    <SheetCompact v-if="compact" />
    <SheetGauges v-else />
    <SheetRage />
    <SheetStats />
    <SheetGear />
    <SheetTalent />
    <SheetTechniques v-if="!isMage" />
    <SheetMagic v-else />
    <SheetActions v-if="campaignId" />
  </div>
</template>

<style scoped>
.sheet-root { color: var(--sh-ink); font-family: var(--sh-font); }
</style>
