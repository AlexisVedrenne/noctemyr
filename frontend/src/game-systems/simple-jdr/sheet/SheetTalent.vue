<script setup lang="ts">
import { TALENT_KEYS, type TalentKey } from '../types'
import { injectSheet } from './sheetContext'

/** The talent, which is the class of the character. */
const { st, sheet, canEdit, patch, pickerTier, pickerTechSlot } = injectSheet()

async function setTalent(key: TalentKey) {
  if (!canEdit.value || sheet.value.talent === key) return
  pickerTier.value = null
  pickerTechSlot.value = null
  await patch({ talent: key, manaCurrent: 999 })
}
</script>

<template>
  <div class="section-label">{{ st('section.talent') }}</div>
  <div class="row q-col-gutter-xs q-mb-sm">
    <div v-for="tk in TALENT_KEYS" :key="tk" class="col-6">
      <div
        class="talent-option"
        :class="{
          'talent-selected-mage': sheet.talent === tk && tk === 'mage_ne',
          'talent-selected-fighter': sheet.talent === tk && tk !== 'mage_ne',
          'talent-unselected': sheet.talent !== tk,
          'cursor-pointer': canEdit && sheet.talent !== tk,
        }"
        @click="setTalent(tk)"
      >
        <div class="talent-opt-name">{{ st(`talents.${tk}.label`) }}</div>
        <div class="talent-opt-desc">{{ st(`talents.${tk}.desc`) }}</div>
        <div class="talent-type-tag" :class="tk === 'mage_ne' ? 'tag-mage' : 'tag-fighter'">
          {{ tk === 'mage_ne' ? st('tagMage') : st('tagFighter') }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
/* ── Talent (class) ── */
.talent-option {
  padding: 8px 10px; border-radius: 8px; border: 1px solid var(--sh-line);
  background: var(--sh-surface); transition: border-color 0.12s, background 0.12s;
  position: relative;
}
.talent-option.cursor-pointer:hover {
  border-color: color-mix(in srgb, var(--sh-accent) 35%, transparent); background: var(--sh-surface-raised);
}
.talent-selected-mage {
  background: rgba(91,33,182,0.18) !important;
  border-color: rgba(139,92,246,0.5) !important;
  box-shadow: 0 0 10px rgba(139,92,246,0.15);
}
.talent-selected-fighter {
  background: rgba(245,158,11,0.12) !important;
  border-color: rgba(245,158,11,0.42) !important;
  box-shadow: 0 0 10px rgba(245,158,11,0.10);
}
.talent-unselected { opacity: 0.45; }
.talent-opt-name { font-family: var(--sh-title-font); font-size: 0.95rem; font-weight: 400; color: var(--sh-ink); margin-bottom: 2px; }
.talent-opt-desc { font-size: 0.6875rem; color: var(--sh-ink-muted); margin-bottom: 4px; }
.talent-type-tag { display: inline-block; font-size: 0.625rem; font-weight: 700; padding: 1px 5px; border-radius: 10px; letter-spacing: 0.05em; }
.tag-mage { background: rgba(139,92,246,0.2); color: #c4b5fd; border: 1px solid rgba(139,92,246,0.3); }
.tag-fighter { background: rgba(245,158,11,0.12); color: #FBBF24; border: 1px solid rgba(245,158,11,0.28); }
</style>
