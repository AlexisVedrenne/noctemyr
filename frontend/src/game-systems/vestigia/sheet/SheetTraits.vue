<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useCondition } from './useCondition'

/** Affinity and resistance. */
const { st, sheet, canEdit, patch, affinityDraft } = injectSheet()
const { adjustResistance } = useCondition()

async function commitAffinity() {
  const val = affinityDraft.value.trim() || null
  if (val !== sheet.value.affinity) await patch({ affinity: val })
}
</script>

<template>
  <!-- Affinity -->
  <div class="section affinity-section">
    <div class="section-title">{{ st('affinity') }}</div>
    <q-input v-if="canEdit" v-model="affinityDraft" dense outlined dark
      :placeholder="st('affinityPlaceholder')" :aria-label="st('affinity')" class="affinity-input"
      @blur="commitAffinity" @keyup.enter="commitAffinity" />
    <template v-else>
      <div v-if="sheet.affinity" class="affinity-chip">
        <q-icon name="mdi-star-four-points" color="purple-4" size="16px" />
        {{ sheet.affinity }}
      </div>
      <div v-else class="affinity-empty">{{ st('noAffinity') }}</div>
    </template>
  </div>

  <!-- Resistance -->
  <div v-if="canEdit || sheet.resistance > 0" class="section resist-section">
    <div class="section-title">{{ st('resistance') }}</div>
    <div class="resist-row">
      <q-icon name="mdi-shield-half-full" color="blue-3" size="18px" />
      <span class="resist-desc">{{ st('resistanceSource') }}</span>
      <template v-if="canEdit">
        <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
          :disable="sheet.resistance <= 0" @click="adjustResistance(-1)" />
        <span class="resist-val-edit">{{ sheet.resistance }}</span>
        <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-4"
          @click="adjustResistance(+1)" />
      </template>
      <q-badge v-else color="blue-8" class="resist-val">{{ sheet.resistance }}</q-badge>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.resist-val {
  font-size: 13px;
  font-weight: 700;
}
.affinity-section {
  margin-bottom: 4px;
}
.affinity-input {
  font-size: 13px;
}
.affinity-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(156, 39, 176, 0.15);
  border: 1px solid rgba(156, 39, 176, 0.4);
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 500;
  color: #ce93d8;
}
.affinity-empty {
  font-size: 12px;
  color: var(--sh-ink-muted);
  font-style: italic;
}
.resist-section {
  margin-bottom: 4px;
}
.resist-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.resist-desc {
  flex: 1;
  font-size: 13px;
  color: var(--sh-ink-muted);
}
.resist-val-edit {
  font-size: 15px;
  font-weight: 700;
  min-width: 20px;
  text-align: center;
  color: #90caf9;
}
</style>
