<script setup lang="ts">
import { watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import SheetAttributes from './sheet/SheetAttributes.vue'
import SheetCompact from './sheet/SheetCompact.vue'
import SheetGauges from './sheet/SheetGauges.vue'
import SheetInCombat from './sheet/SheetInCombat.vue'
import SheetTraits from './sheet/SheetTraits.vue'
import SheetWeapons from './sheet/SheetWeapons.vue'
import { provideSheet } from './sheet/sheetContext'

/** Sheet of Vestigia: gauges only, short sheet of a fight, or the whole sheet (its parts are in `sheet/`). */
const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { sheet } = provideSheet(props, emit)

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',        current: s.pvCurrent,        max: s.pvMax,        color: 'hp'      },
      { key: 'endurance', current: s.enduranceCurrent, max: s.enduranceMax, color: 'default' },
    ],
  })
}, { immediate: true })
</script>

<template>
  <div class="vestigia-sheet" :class="{ compact }">
    <SheetCompact v-if="compact" />
    <SheetInCombat v-else-if="inCombat" />
    <template v-else>
      <SheetGauges />
      <SheetAttributes />
      <SheetTraits />
      <SheetWeapons />
    </template>
  </div>
</template>

<style scoped lang="scss">
.vestigia-sheet {
  padding: 4px 0;
  color: var(--sh-ink);
  font-family: var(--sh-font);
}
</style>
