<script setup lang="ts">
import { computed } from 'vue'
import { XP_FOR_LEVEL } from '../data'
import { xpForNext } from '../rules'
import { CLASS_ICONS } from './classIcons'
import { injectSheet } from './sheetContext'
import { useSheetFormat } from './useSheetFormat'

/** Top of the sheet: crest of the class, level, species, background, XP, Heroic Inspiration. */
const emit = defineEmits<{ identity: []; levelUp: []; guided: [] }>()
const { s, st, canEdit, patch } = injectSheet()
const { numberFormat } = useSheetFormat()
const nextXp = computed(() => xpForNext(s.value.level))
/** Share of the way from this level's XP to the next one. */
const xpPercent = computed(() => {
  const next = nextXp.value
  if (next == null) return 100
  const from = XP_FOR_LEVEL[s.value.level - 1] ?? 0
  return Math.max(0, Math.min(100, ((s.value.xp - from) / Math.max(1, next - from)) * 100))
})
</script>

<template>
  <header class="p5-banner">
    <div class="p5-crest" :title="st(`classes.${s.classKey}`)">
      <svg viewBox="0 0 58 66" aria-hidden="true">
        <path d="M29 2 L54 10 V30 C54 48 42 58 29 64 C16 58 4 48 4 30 V10 Z" class="p5-crest-fill" stroke-width="2.5" />
        <path d="M29 8 L48 14 V30 C48 44 39 52 29 57 C19 52 10 44 10 30 V14 Z" fill="none" class="p5-crest-inner" stroke-width=".8" />
      </svg>
      <q-icon :name="CLASS_ICONS[s.classKey]" class="p5-crest-icon" />
      <span class="p5-crest-lv">{{ st('levelShort', { n: s.level }) }}</span>
    </div>
    <div class="p5-ident">
      <h2 class="p5-title">{{ st(`classes.${s.classKey}`) }}</h2>
      <div class="p5-line">
        <b>{{ st(`species.${s.speciesKey}`) }}</b> · {{ st(`backgrounds.${s.backgroundKey}`) }}
        <button v-if="canEdit" type="button" class="p5-edit" :aria-label="st('identityTitle')" @click="emit('identity')"><q-icon name="mdi-pencil" />{{ st('editIdentity') }}</button>
      </div>
      <div v-if="canEdit" class="p5-grow">
        <button v-if="s.level < 20" type="button" class="p5-edit p5-levelup" @click="emit('levelUp')"><q-icon name="mdi-arrow-up-bold-circle" />{{ st('ft.levelUp') }}</button>
        <button type="button" class="p5-edit p5-guided" @click="emit('guided')"><q-icon name="mdi-feather" />{{ st('ft.createGuided') }}</button>
      </div>
      <div class="p5-xp">
        <span class="p5-num">{{ numberFormat.format(s.xp) }} {{ st('xp') }}</span>
        <div class="p5-xp-track" role="progressbar" :aria-valuenow="Math.round(xpPercent)" aria-valuemin="0" aria-valuemax="100" :aria-label="st('xp')"><i :style="{ width: `${xpPercent}%` }" /></div>
        <span class="p5-lbl">{{ nextXp == null ? st('xpMax') : st('xpNext', { n: numberFormat.format(nextXp) }) }}</span>
      </div>
    </div>
    <button type="button" class="p5-insp" :class="{ on: s.inspiration }" :aria-pressed="s.inspiration" :aria-label="st('inspiration')" :disabled="!canEdit" @click="patch({ inspiration: !s.inspiration })">
      <q-icon name="mdi-star-four-points" />
      <small>{{ st('inspirationShort') }}</small>
      <q-tooltip>{{ st('inspiration') }} — {{ st('inspirationTip') }}</q-tooltip>
    </button>
  </header>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-title { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
.p5-banner { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 2px 22px 0 8px; }
.p5-crest { width: 58px; height: 66px; position: relative; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35)); }
.p5-crest svg { width: 100%; height: 100%; }
.p5-crest-fill { fill: var(--crimson); stroke: var(--gold); }
.p5-crest-inner { stroke: var(--gold-hi); opacity: 0.7; }
.p5-crest-icon { position: absolute; top: 15px; left: 50%; transform: translateX(-50%); font-size: 26px; color: #f6e7c4; }
.p5-crest-lv { position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); background: var(--gold); color: #1d1206; font: 700 0.68rem Inter, sans-serif; padding: 1px 7px; border-radius: 999px; box-shadow: 0 0 0 2px var(--paper); white-space: nowrap; }
.p5-title { margin: 0; font-size: 1.45rem; line-height: 1.05; letter-spacing: 0; }
.p5-line { color: var(--ink-2); font-size: 0.82rem; margin-top: 2px; }
.p5-line b { color: var(--ink); font-weight: 600; }
.p5 .p5-edit { margin-left: 8px; display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--gold); border-radius: 999px; background: var(--seal); color: var(--crimson); cursor: pointer; padding: 1px 9px 1px 7px; font-size: 0.74rem; font-weight: 600; vertical-align: 1px; }
.p5-edit .q-icon { font-size: 13px; }
.p5-edit:hover { background: var(--crimson); color: var(--crimson-ink); border-color: var(--crimson); }
.p5-grow { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.p5 .p5-grow .p5-edit { margin-left: 0; }
.p5 .p5-levelup { background: var(--crimson); color: var(--crimson-ink); border-color: var(--crimson); }
.p5 .p5-levelup:hover { background: var(--gold); border-color: var(--gold); color: #1d1206; }
.p5-xp { margin-top: 6px; display: flex; align-items: center; gap: 8px; font-size: 0.7rem; color: var(--ink-3); }
.p5-xp-track { flex: 1; max-width: 220px; height: 5px; background: var(--line); border-radius: 3px; overflow: hidden; }
.p5-xp-track i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold), var(--gold-hi)); }
.p5-insp { width: 50px; height: 50px; border-radius: 50%; border: 2px dashed var(--ink-3); background: transparent; cursor: pointer; display: grid; place-items: center; color: var(--ink-3); position: relative; transition: all 0.2s; }
.p5-insp .q-icon { font-size: 26px; }
.p5-insp small { position: absolute; bottom: -16px; font-size: 0.58rem; letter-spacing: 0.05em; text-transform: uppercase; white-space: nowrap; color: var(--ink-2); }
.p5-insp.on { border: 2px solid var(--gold-hi); background: radial-gradient(circle, #fff6c9 0%, var(--gold-hi) 45%, var(--gold) 100%); color: #3a2405; box-shadow: 0 0 14px rgba(216, 169, 59, 0.75); }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-banner { position: relative; grid-template-columns: auto 1fr; padding: 0 40px 0 4px; gap: 10px; }
  .p5-crest { width: 46px; height: 52px; }
  .p5-crest-icon { top: 11px; font-size: 20px; }
  .p5-title { font-size: 1.25rem; }
  .p5-insp { position: absolute; top: 0; right: 0; width: 36px; height: 36px; }
  .p5-insp .q-icon { font-size: 20px; }
  .p5-insp small { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .p5-insp { transition: none; }
}
.p5.still .p5-insp { transition: none; }
</style>
