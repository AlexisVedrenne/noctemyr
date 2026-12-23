<script setup lang="ts">
import { INGREDIENT_ICONS } from '../types'
import { injectSheet } from './sheetContext'

/** Tab "gear": maximum load, ingredients. */
const { st, sheet, canEdit, patch } = injectSheet()

type IngKey = 'ferraille' | 'tissu' | 'chimique' | 'electronique'
const ING_KEYS: IngKey[] = ['ferraille', 'tissu', 'chimique', 'electronique']

async function adjustIngredient(key: IngKey, delta: number) {
  const cur = sheet.value.ingredients[key]
  const next = Math.max(0, cur + delta)
  await patch({ ingredients: { ...sheet.value.ingredients, [key]: next } })
}
</script>

<template>
  <!-- Maximum load -->
  <div class="section">
    <div class="section-title">{{ st('carry') }}</div>
    <div class="charge-row">
      <q-icon name="mdi-weight-kilogram" color="blue-grey-4" size="16px" />
      <span class="charge-label">{{ st('chargeMax') }}</span>
      <span class="charge-val">{{ st('kg', { n: sheet.chargeMax }) }}</span>
      <span class="charge-formula">{{ st('chargeFormula') }}</span>
    </div>
  </div>

  <!-- Ingredients -->
  <div class="section">
    <div class="section-title">{{ st('ingredientsTitle') }}</div>
    <div class="ingredients-grid">
      <div v-for="key in ING_KEYS" :key="key" class="ingredient-row">
        <q-icon :name="INGREDIENT_ICONS[key]" size="14px" color="brown-3" />
        <span class="ing-name">{{ st(`ingredients.${key}`) }}</span>
        <template v-if="canEdit">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-6"
            :disable="sheet.ingredients[key] <= 0" @click="adjustIngredient(key, -1)" />
          <span class="ing-val">{{ sheet.ingredients[key] }}</span>
          <q-btn flat round dense icon="mdi-plus" size="xs" color="brown-4"
            @click="adjustIngredient(key, +1)" />
        </template>
        <q-badge v-else color="brown-9" class="ing-badge">{{ sheet.ingredients[key] }}</q-badge>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.charge-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 13px;
}
.charge-label { flex: 1; color: var(--sh-ink-muted); }
.charge-val { font-weight: 700; color: #90caf9; }
.charge-formula { font-size: 11px; color: var(--sh-ink-faint); }
.ingredients-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ingredient-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
}
.ing-name { flex: 1; font-size: 12px; color: var(--sh-ink-muted); }
.ing-val { font-size: 14px; font-weight: 700; color: #a1887f; min-width: 20px; text-align: center; }
.ing-badge { font-size: 11px; }
</style>
