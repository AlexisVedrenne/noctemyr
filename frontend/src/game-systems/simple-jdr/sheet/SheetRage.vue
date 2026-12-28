<script setup lang="ts">
import { computed } from 'vue'
import { isRaging, RAGE_DAMAGE } from '../types'
import { injectSheet } from './sheetContext'

/** Says that the Berserker is raging, as soon as its hit points fall under half. */
const { st, sheet } = injectSheet()
const raging = computed(() => isRaging(sheet.value))
</script>

<template>
  <!-- The region stays on the page: screen readers only announce what changes inside it. -->
  <div role="status">
    <Transition name="rage">
      <div v-if="raging" class="rage q-mb-sm">
        <q-icon name="mdi-fire" size="22px" class="rage-flame" aria-hidden="true" />
        <span class="rage-name">{{ st('rage.on') }}</span>
        <span class="rage-effect">{{ st('rage.effect', { n: RAGE_DAMAGE }) }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.rage {
  display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 8px;
  background: linear-gradient(90deg, rgba(185,28,28,0.5), rgba(185,28,28,0.12));
  border: 1px solid rgba(239,68,68,0.55); box-shadow: 0 0 14px rgba(239,68,68,0.25);
}
.rage-flame { color: #fb923c; animation: rage-flicker 1.6s ease-in-out infinite; }
.rage-name { font-family: var(--sh-title-font); font-size: 1.05rem; line-height: 1.2; color: #fecaca; }
.rage-effect { margin-left: auto; font-size: 0.75rem; font-weight: 700; color: #fecaca; }
.rage-enter-active { transition: opacity 0.25s ease-out, transform 0.25s ease-out; }
.rage-leave-active { transition: opacity 0.15s ease-in; }
.rage-enter-from { opacity: 0; transform: scale(0.94); }
.rage-leave-to { opacity: 0; }
@keyframes rage-flicker { 50% { transform: scale(1.14); color: #fde047; } }
@media (prefers-reduced-motion: reduce) {
  .rage-flame { animation: none; }
  .rage-enter-active, .rage-leave-active { transition: none; }
}
</style>
