<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useRows } from './useRows'

/** Lines of this character in no group (or in a group the GM removed). */
const { t, canEdit, campaignId, sendRoll } = injectSheet()
const { looseExtras, setRow, removeExtra } = useRows()
</script>

<template>
  <section v-if="looseExtras.length" class="g-group">
    <h3 class="g-title"><span>{{ t('game.genericSheet.otherLines') }}</span></h3>
    <ul class="g-list">
      <li v-for="row in looseExtras" :key="row.id" class="g-row">
        <button type="button" class="g-row-roll" :data-shortcut="`stat.${row.id}`" :disabled="!campaignId" :title="row.formula" :aria-label="t('game.genericSheet.rollStat', { name: row.name, value: row.main })" @click="sendRoll(row.formula)">
          <q-icon name="mdi-dice-d20-outline" size="15px" class="g-row-die" />
          <span class="g-row-name">{{ row.name }}</span>
          <span class="g-pill">{{ row.main }}</span>
        </button>
        <div v-if="canEdit" class="g-row-adj">
          <q-btn flat round dense size="xs" icon="remove" :aria-label="t('game.genericSheet.less', { name: row.name })" @click="setRow(row, row.value - 1)" />
          <q-btn flat round dense size="xs" icon="add" :aria-label="t('game.genericSheet.more', { name: row.name })" @click="setRow(row, row.value + 1)" />
          <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="t('game.genericSheet.removeLine', { name: row.name })" @click="removeExtra(row.id)" />
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./sheet.css"></style>
