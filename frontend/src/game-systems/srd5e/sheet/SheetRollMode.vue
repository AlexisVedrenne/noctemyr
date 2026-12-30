<script setup lang="ts">
import { injectSheet } from './sheetContext'

/** Advantage / normal / Disadvantage for the next rolls, always at hand. */
const { st, rollMode } = injectSheet()
</script>

<template>
  <div class="p5-mode">
    <div class="p5-mode-seg" role="radiogroup" :aria-label="st('modeLabel')">
      <button v-for="m in (['dis', 'normal', 'adv'] as const)" :key="m" type="button" role="radio" :class="[m, { on: rollMode === m }]"
        :aria-checked="rollMode === m" :aria-label="st(`mode.${m}`)" :title="st(`mode.${m}`)" @click="rollMode = m">
        <template v-if="m === 'dis'">▼<span class="p5-lbl">&nbsp;{{ st('mode.dis') }}</span></template>
        <template v-else-if="m === 'adv'">▲<span class="p5-lbl">&nbsp;{{ st('mode.adv') }}</span></template>
        <template v-else><span class="p5-lbl">{{ st('mode.normal') }}</span><span class="p5-ico-n">d20</span></template>
      </button>
    </div>
    <span class="p5-mode-hint"><kbd>{{ st('keyShift') }}</kbd> + {{ st('click') }} = {{ st('mode.adv') }} · <kbd>Ctrl</kbd> + {{ st('click') }} = {{ st('mode.dis') }}</span>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-mode { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 8px; margin: 14px -4px 0; padding: 6px 4px; background: var(--paper); border-radius: 8px; }
.p5-mode-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 999px; overflow: hidden; background: var(--paper-2); }
.p5-mode-seg button { border: 0; background: none; padding: 5px 12px; font-size: 0.76rem; cursor: pointer; display: inline-flex; align-items: center; color: var(--ink-2); }
.p5-mode-seg button + button { border-left: 1px solid var(--line); }
.p5-mode-seg button.dis:not(.on) { color: var(--bad); }
.p5-mode-seg button.adv:not(.on) { color: var(--good); }
.p5-mode-seg button.on.dis { background: var(--bad); color: #fff; }
.p5-mode-seg button.on.normal { background: var(--ink); color: var(--paper); }
.p5-mode-seg button.on.adv { background: var(--good); color: #fff; }
.p5-mode-hint { font-size: 0.66rem; color: var(--ink-3); }
.p5-mode-hint kbd { font: 600 0.62rem Inter, sans-serif; padding: 0 4px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; background: var(--paper-2); color: var(--ink-2); }
@container sheet (max-width: 540px) {
  .p5-mode-hint { display: none; }
}
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-mode { margin-top: 10px; }
  .p5-mode-seg { flex: 1; }
  .p5-mode-seg button { flex: 1; justify-content: center; padding: 5px 0; font-weight: 600; }
}
</style>
