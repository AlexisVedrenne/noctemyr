<script setup lang="ts">
import { computed } from 'vue'
import { injectSheet } from './sheetContext'

/** HP and AC on one line (token bar, lists). */
const { s } = injectSheet()
const hpPercent = computed(() => (s.value.pvMax > 0 ? Math.min(100, (s.value.pvCurrent / s.value.pvMax) * 100) : 0))
</script>

<template>
  <div class="dnd-sheet compact">
    <div class="dnd-compact">
      <q-icon name="mdi-heart" color="red-4" size="14px" />
      <q-linear-progress :value="hpPercent / 100" color="red-6" track-color="grey-9" rounded size="10px" class="col" />
      <span class="dnd-compact-val">{{ s.pvCurrent }}/{{ s.pvMax }}<template v-if="s.hpTemp"> +{{ s.hpTemp }}</template></span>
      <span class="dnd-compact-ac"><q-icon name="mdi-shield-half-full" size="13px" />{{ s.ac }}</span>
    </div>
  </div>
</template>

<style scoped>
/* ═══ Compact ═══ */
.dnd-compact { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--sh-ink); }
.dnd-compact-val { font-weight: 600; white-space: nowrap; }
.dnd-compact-ac { display: inline-flex; align-items: center; gap: 2px; color: var(--sh-ink-muted); }
</style>
