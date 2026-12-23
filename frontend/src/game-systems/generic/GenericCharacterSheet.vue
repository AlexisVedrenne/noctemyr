<script setup lang="ts">
import { computed, watch } from 'vue'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import SheetAbilities from './sheet/SheetAbilities.vue'
import SheetGroup from './sheet/SheetGroup.vue'
import SheetHead from './sheet/SheetHead.vue'
import SheetLooseLines from './sheet/SheetLooseLines.vue'
import { provideSheet, type GenericSheetEmits, type GenericSheetProps } from './sheet/sheetContext'
import { useGauges } from './sheet/useGauges'

/**
 * Sheet of the generic system: the GM's groups (campaign settings; the first in medallions, the
 * others in lists), the character's own lines in those groups, gauges, defense, abilities.
 * Its parts are in `sheet/`.
 */
const props = defineProps<GenericSheetProps>()
const emit = defineEmits<GenericSheetEmits>()

const context = provideSheet(props, emit)
const { t, config: settings } = context
// `inject` does not see what the same component provides: the state is given.
const { resources } = useGauges(context)

const summary = computed<SheetSummary>(() => ({
  resources: resources.value.map((r) => ({ key: r.key, current: r.current, max: r.max, color: r.key === 'hp' ? 'hp' as const : 'default' as const })),
}))
watch(summary, (s) => emit('summary', s), { immediate: true })
</script>

<template>
  <div class="gsheet" :class="{ 'gsheet--compact': compact }">
    <SheetHead />
    <template v-if="!compact">
      <p v-if="!settings.groups.length" class="g-empty">{{ t('game.genericSheet.noStats') }}</p>
      <SheetGroup v-for="(group, i) in settings.groups" :key="group.id" :group="group" :medals="i === 0" />
      <SheetLooseLines />
      <SheetAbilities />
    </template>
  </div>
</template>

<style scoped>
.gsheet {
  color: var(--sh-ink); font-family: var(--sh-font); padding: 4px;
  /* Flat buttons, the ability form's button and focus take the sheet's accent (the game's old identity is indigo). */
  --color-primary: var(--sh-accent);
  --color-primary-soft: transparent;
  --q-primary: var(--sh-accent);
  --g-gold-line: color-mix(in srgb, var(--sh-accent) 40%, transparent);
}
.g-empty { margin: 12px 2px; font-size: 0.8125rem; color: var(--sh-ink-muted); }
</style>
