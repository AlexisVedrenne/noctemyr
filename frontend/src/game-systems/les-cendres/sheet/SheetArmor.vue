<script setup lang="ts">
import { injectSheet } from './sheetContext'

/** Armor bonus (0 to 5). */
const { st, sheet, canEdit, patch } = injectSheet()

async function adjustArmor(delta: number) {
  const next = Math.max(0, Math.min(5, sheet.value.armorBonus + delta))
  await patch({ armorBonus: next })
}
</script>

<template>
  <div class="section">
    <div class="section-title">{{ st('armor') }}</div>
    <div class="armor-row">
      <q-icon name="mdi-shield" color="blue-grey-4" size="16px" />
      <span class="armor-label">{{ st('armorBonus') }}</span>
      <template v-if="canEdit">
        <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
          :disable="sheet.armorBonus <= 0" @click="adjustArmor(-1)" />
        <span class="armor-val">+{{ sheet.armorBonus }}</span>
        <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-grey-4"
          :disable="sheet.armorBonus >= 5" @click="adjustArmor(+1)" />
      </template>
      <q-badge v-else color="blue-grey-8">+{{ sheet.armorBonus }}</q-badge>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.armor-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
}
.armor-label { flex: 1; font-size: 13px; color: var(--sh-ink-muted); }
.armor-val {
  font-size: 15px;
  font-weight: 700;
  color: #90caf9;
  min-width: 20px;
  text-align: center;
}
</style>
