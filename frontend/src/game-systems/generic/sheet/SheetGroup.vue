<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { LIMITS, newId, type GenericGroup } from '../types'
import { injectSheet } from './sheetContext'
import { useRows } from './useRows'

/** A group of the GM, in medallions (the first one) or in a list; click = roll. */
defineProps<{ group: GenericGroup; medals: boolean }>()
const { t, sheet, canEdit, campaignId, patch, sendRoll, addingTo, newExtra } = injectSheet()
const { rowsOf, modeHint, setRow, removeExtra } = useRows()

const addInput = ref<HTMLInputElement | null>(null)
function openAdd(groupId: string) {
  addingTo.value = groupId
  newExtra.value = ''
  void nextTick(() => addInput.value?.focus())
}
async function addExtra(groupId: string) {
  const name = newExtra.value.trim()
  if (!name) return
  await patch({ extras: [...sheet.value.extras, { id: newId('x'), name, value: 0, groupId }] })
  newExtra.value = ''
  addingTo.value = null
}
</script>

<template>
  <section class="g-group">
    <h3 class="g-title">
      <span>{{ group.name }}</span>
      <span v-if="modeHint(group)" class="g-title-hint">{{ modeHint(group) }}</span>
    </h3>

    <div v-if="medals" class="g-medals">
      <div v-for="row in rowsOf(group)" :key="row.id" class="g-medal">
        <button
          type="button" class="g-medal-roll" :disabled="!campaignId"
          :title="row.formula"
          :aria-label="t('game.genericSheet.rollStat', { name: row.name, value: row.main })"
          :data-shortcut="`stat.${row.id}`"
          @click="sendRoll(row.formula)"
        >
          <span class="g-medal-ring">
            <span class="g-medal-main">{{ row.main }}</span>
          </span>
          <span v-if="row.sub !== null" class="g-medal-sub">{{ row.sub }}</span>
        </button>
        <span class="g-medal-name">{{ row.name }}<q-icon v-if="row.own" name="mdi-star-four-points" size="9px" class="g-own-mark" :aria-label="t('game.genericSheet.ownLine')" /></span>
        <div v-if="canEdit" class="g-medal-adj">
          <q-btn flat round dense size="xs" icon="remove" :aria-label="t('game.genericSheet.less', { name: row.name })" @click="setRow(row, row.value - 1)" />
          <q-btn flat round dense size="xs" icon="add" :aria-label="t('game.genericSheet.more', { name: row.name })" @click="setRow(row, row.value + 1)" />
          <q-btn v-if="row.own" flat round dense size="xs" icon="mdi-close" :aria-label="t('game.genericSheet.removeLine', { name: row.name })" @click="removeExtra(row.id)" />
        </div>
      </div>
    </div>

    <ul v-else class="g-list">
      <li v-for="row in rowsOf(group)" :key="row.id" class="g-row">
        <button
          type="button" class="g-row-roll" :disabled="!campaignId"
          :title="row.formula"
          :aria-label="t('game.genericSheet.rollStat', { name: row.name, value: row.main })"
          :data-shortcut="`stat.${row.id}`"
          @click="sendRoll(row.formula)"
        >
          <q-icon name="mdi-dice-d20-outline" size="15px" class="g-row-die" />
          <span class="g-row-name">{{ row.name }}<q-icon v-if="row.own" name="mdi-star-four-points" size="9px" class="g-own-mark" :aria-label="t('game.genericSheet.ownLine')" /></span>
          <span v-if="row.sub !== null" class="g-row-sub">{{ row.sub }}</span>
          <span class="g-pill">{{ row.main }}</span>
        </button>
        <div v-if="canEdit" class="g-row-adj">
          <q-btn flat round dense size="xs" icon="remove" :aria-label="t('game.genericSheet.less', { name: row.name })" @click="setRow(row, row.value - 1)" />
          <q-btn flat round dense size="xs" icon="add" :aria-label="t('game.genericSheet.more', { name: row.name })" @click="setRow(row, row.value + 1)" />
          <q-btn v-if="row.own" flat round dense size="xs" icon="mdi-close" :aria-label="t('game.genericSheet.removeLine', { name: row.name })" @click="removeExtra(row.id)" />
        </div>
      </li>
    </ul>

    <!-- A line of this character only, in this group -->
    <template v-if="canEdit && sheet.extras.length < LIMITS.extras">
      <form v-if="addingTo === group.id" class="g-add" @submit.prevent="addExtra(group.id)" @keydown.esc.stop.prevent="addingTo = null">
        <input
          ref="addInput" v-model="newExtra" class="g-input" :maxlength="LIMITS.name"
          :placeholder="t('game.genericSheet.extraName')" :aria-label="t('game.genericSheet.extraName')"
        />
        <q-btn flat dense no-caps type="submit" :disable="!newExtra.trim()" :label="t('game.genericSheet.addLine')" />
        <q-btn flat round dense size="sm" icon="mdi-close" :aria-label="t('common.cancel')" @click="addingTo = null" />
      </form>
      <button v-else type="button" class="g-add-open" @click="openAdd(group.id)">
        <q-icon name="add" size="14px" />{{ t('game.genericSheet.addTo', { group: group.name }) }}
      </button>
    </template>
  </section>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.g-title-hint { order: 2; font-family: var(--sh-font); font-size: 0.6875rem; color: var(--sh-ink-faint); letter-spacing: 0.04em; }
/* First group: medallions */
.g-medals { display: grid; grid-template-columns: repeat(auto-fill, minmax(86px, 1fr)); gap: 10px 6px; }
.g-medal { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; }
.g-medal-roll {
  position: relative; display: grid; place-items: center; padding: 0; border: 0; background: none;
  color: inherit; font: inherit; cursor: pointer; border-radius: 50%;
}
.g-medal-roll:disabled { cursor: default; }
.g-medal-roll:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 3px; }
.g-medal-ring {
  display: grid; place-items: center; width: 58px; height: 58px; border-radius: 50%;
  border: 2px solid var(--g-gold-line);
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--sh-accent) 14%, var(--sh-surface-raised, var(--sh-surface))), var(--sh-surface) 70%);
  box-shadow: inset 0 0 0 3px var(--sh-surface), inset 0 0 0 4px color-mix(in srgb, var(--sh-accent) 18%, transparent), 0 2px 8px rgba(0, 0, 0, 0.35);
  transition: border-color 0.15s, transform 0.15s var(--sg-ease, ease);
}
.g-medal-roll:not(:disabled):hover .g-medal-ring { border-color: var(--sh-accent); transform: scale(1.05); }
.g-medal-main { font-family: var(--sh-title-font); font-size: 1.45rem; line-height: 1; font-variant-numeric: tabular-nums; }
.g-medal-sub {
  position: absolute; bottom: -6px; left: 50%; transform: translateX(-50%);
  min-width: 26px; padding: 1px 6px; border-radius: 999px; text-align: center;
  background: var(--sh-surface); border: 1px solid var(--g-gold-line);
  font-size: 0.6875rem; font-weight: 600; color: var(--sh-ink-muted);
}
.g-medal-name {
  max-width: 100%; margin-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.6875rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--sh-ink-muted);
}
.g-medal-adj { display: flex; justify-content: center; opacity: 0; transition: opacity 0.15s; }
.g-medal:hover .g-medal-adj, .g-medal:focus-within .g-medal-adj { opacity: 1; }
.g-medal-adj :deep(.q-btn) { color: var(--sh-ink-muted) !important; }
.g-own-mark { margin-left: 3px; vertical-align: 1px; color: var(--sh-accent); }
.g-row-sub { font-size: 0.6875rem; color: var(--sh-ink-faint); font-variant-numeric: tabular-nums; }
/* Adding a line */
.g-add-open {
  display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; padding: 3px 8px;
  border: 1px dashed var(--g-gold-line); border-radius: 4px; background: none;
  color: var(--sh-ink-muted); font: inherit; font-size: 0.75rem; cursor: pointer;
}
.g-add-open:hover, .g-add-open:focus-visible { color: var(--sh-accent); border-color: var(--sh-accent); outline: none; }
.g-add { display: flex; align-items: center; gap: 6px; margin-top: 8px; }
.g-input {
  flex: 1; min-width: 0; padding: 6px 8px; border: 1px solid var(--sh-line); border-radius: 4px;
  background: transparent; color: var(--sh-ink); font: inherit; font-size: 0.8125rem;
}
.g-input:focus { outline: none; border-color: var(--sh-accent); }
/* Touch: the hover-only buttons stay visible. */
@media (hover: none) {
  .g-medal-adj { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .g-medal-ring { transition: none; }
}
</style>
