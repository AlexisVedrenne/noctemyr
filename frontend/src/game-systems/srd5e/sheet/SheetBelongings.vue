<script setup lang="ts">
import { reactive, watch } from 'vue'
import { injectSheet } from './sheetContext'

/** Coins, proficiencies, languages, notes, adjustments of the initiative and the speed. */
const { s, st, canEdit, patch } = injectSheet()

// Texts, saved when leaving the field.
const drafts = reactive({ languages: '', training: '', notes: '' })
watch(s, (v) => { drafts.languages = v.languages; drafts.training = v.training; drafts.notes = v.notes }, { immediate: true })
function commitText(key: 'languages' | 'training' | 'notes') {
  if (drafts[key] !== s.value[key]) void patch({ [key]: drafts[key] })
}
const COINS = ['cp', 'sp', 'ep', 'gp', 'pp'] as const
</script>

<template>
  <div>
    <div class="p5-rule"><span>{{ st('currency') }}</span></div>
    <div class="p5-coins">
      <label v-for="c in COINS" :key="c" class="p5-coin" :class="c">
        <input v-if="canEdit" type="number" min="0" :value="s.currency[c]" :aria-label="st(`coins.${c}`)" @change="patch({ currency: { [c]: Number(($event.target as HTMLInputElement).value) } })">
        <i v-else>{{ s.currency[c] }}</i>
        <span>{{ st(`coins.${c}`) }}</span>
      </label>
    </div>
    <template v-for="key in (['training', 'languages', 'notes'] as const)" :key="key">
      <div class="p5-rule"><span>{{ st(key) }}</span></div>
      <textarea v-if="canEdit" v-model="drafts[key]" class="p5-text" rows="2" :aria-label="st(key)" @blur="commitText(key)" />
      <p v-else class="p5-text p5-text--ro">{{ s[key] || '—' }}</p>
    </template>
    <div v-if="canEdit" class="p5-adjust">
      <q-input :model-value="s.initiativeBonus" type="number" dense outlined :label="st('initiativeBonus')" @change="patch({ initiativeBonus: Number($event) })" />
      <q-input :model-value="s.speedBonus" type="number" step="5" dense outlined :label="st('speedBonus')" @change="patch({ speedBonus: Number($event) })" />
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>

<style scoped>
.p5-coins { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.p5-coin { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 0.62rem; color: var(--ink-3); text-transform: uppercase; letter-spacing: 0.06em; }
.p5-coin input, .p5-coin i { width: 44px; height: 44px; border-radius: 50%; border: 0; text-align: center; font: 1rem Gloock, Georgia, serif; font-style: normal; color: #2a1a05; display: grid; place-items: center; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.2), inset 0 2px 0 rgba(255, 255, 255, 0.45); -moz-appearance: textfield; }
.p5-coin input::-webkit-inner-spin-button, .p5-coin input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.p5-coin.cp input, .p5-coin.cp i { background: #c57b4a; }
.p5-coin.sp input, .p5-coin.sp i { background: #cfd3d8; }
.p5-coin.ep input, .p5-coin.ep i { background: #b9c7a6; }
.p5-coin.gp input, .p5-coin.gp i { background: #e6bf4c; }
.p5-coin.pp input, .p5-coin.pp i { background: #e9edf2; }
.p5-text { display: block; width: 100%; margin: 0; padding: 8px 10px; border-radius: 10px; background: var(--seal); border: 1px solid var(--line); font: 0.8rem/1.4 Inter, sans-serif; color: var(--ink); resize: vertical; field-sizing: content; min-height: 44px; }
.p5-text--ro { white-space: pre-wrap; color: var(--ink-2); }
.p5-adjust { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 12px; }
.p5-adjust :deep(.q-field__native), .p5-adjust :deep(.q-field__label) { color: var(--ink); }
.p5-adjust :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-coins { gap: 2px; }
  .p5-coin input, .p5-coin i { width: 40px; height: 40px; }
}
</style>
