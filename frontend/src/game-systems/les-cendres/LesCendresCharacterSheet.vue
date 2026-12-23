<script setup lang="ts">
import { ref, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import SheetArmor from './sheet/SheetArmor.vue'
import SheetCompact from './sheet/SheetCompact.vue'
import SheetEvolutionTab from './sheet/SheetEvolutionTab.vue'
import SheetGearTab from './sheet/SheetGearTab.vue'
import SheetInCombat from './sheet/SheetInCombat.vue'
import SheetStats from './sheet/SheetStats.vue'
import SheetStatusTab from './sheet/SheetStatusTab.vue'
import SheetWeapons from './sheet/SheetWeapons.vue'
import { provideSheet } from './sheet/sheetContext'

/** Sheet of Les Cendres: gauges only, short sheet of a fight, or four tabs (their parts are in `sheet/`). */
const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { st, sheet } = provideSheet(props, emit)

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',         current: s.pvCurrent,  max: s.pvMax,  color: 'hp'      },
      { key: 'eau',        current: s.eau,         max: 5,        color: 'default' },
      { key: 'nourriture', current: s.nourriture,  max: 5,        color: 'default' },
      { key: 'medecine',   current: s.medecine,    max: 3,        color: 'default' },
    ],
  })
}, { immediate: true })

const activeTab = ref('statut')
</script>

<template>
  <div class="lc-sheet" :class="{ compact }">
    <SheetCompact v-if="compact" />
    <SheetInCombat v-else-if="inCombat" />
    <template v-else>
      <q-tabs
        v-model="activeTab"
        dense align="justify"
        class="lc-tabs"
      >
        <q-tab name="statut"    icon="mdi-heart-pulse"     no-caps :label="st('tabs.statut')" />
        <q-tab name="combat"    icon="mdi-sword"           no-caps :label="st('tabs.combat')" />
        <q-tab name="equip"     icon="mdi-toolbox"         no-caps :label="st('tabs.equip')" />
        <q-tab name="evolution" icon="mdi-dna"             no-caps :label="st('tabs.evolution')" />
      </q-tabs>

      <q-tab-panels v-model="activeTab" animated keep-alive class="lc-panels">
        <q-tab-panel name="statut" class="lc-panel">
          <SheetStatusTab />
        </q-tab-panel>
        <q-tab-panel name="combat" class="lc-panel">
          <SheetStats />
          <SheetArmor v-if="canEdit || sheet.armorBonus > 0" />
          <SheetWeapons />
        </q-tab-panel>
        <q-tab-panel name="equip" class="lc-panel">
          <SheetGearTab />
        </q-tab-panel>
        <q-tab-panel name="evolution" class="lc-panel">
          <SheetEvolutionTab />
        </q-tab-panel>
      </q-tab-panels>
    </template>
  </div>
</template>

<style scoped lang="scss">
.lc-sheet {
  padding: 12px;
  color: var(--sh-ink);
  font-family: var(--sh-font);
}
.lc-tabs {
  background: var(--sh-surface);
  border-bottom: 1px solid var(--sh-line);
  border-radius: 6px 6px 0 0;
  margin: -12px -12px 0 -12px;
  color: var(--sh-ink-muted);

  :deep(.q-tab__label) { font-size: 12px; }
  :deep(.q-tab) { min-height: 40px; padding: 0 8px; }
  :deep(.q-tab--active) { color: var(--sh-accent); }
  :deep(.q-tab__indicator) { background: var(--sh-accent); }
}
.lc-panels {
  background: transparent;
  margin: 0 -12px -12px -12px;
}
.lc-panel {
  padding: 12px;
}
</style>
