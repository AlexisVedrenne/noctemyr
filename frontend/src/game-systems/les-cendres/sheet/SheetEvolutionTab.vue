<script setup lang="ts">
import { MUTATIONS, TECHNIQUES, type MutationKey, type TechniqueKey } from '../types'
import { injectSheet } from './sheetContext'

/** Tab "evolution": mutations, techniques, notes. */
const { st, sheet, canEdit, patch, notesDraft } = injectSheet()

async function toggleMutation(key: MutationKey) {
  if (!canEdit.value) return
  const has = sheet.value.mutations.includes(key)
  const next = has
    ? sheet.value.mutations.filter(m => m !== key)
    : [...sheet.value.mutations, key]
  await patch({ mutations: next })
}

async function toggleTechnique(key: TechniqueKey) {
  if (!canEdit.value) return
  const has = sheet.value.techniques.includes(key)
  const next = has
    ? sheet.value.techniques.filter(t => t !== key)
    : [...sheet.value.techniques, key]
  await patch({ techniques: next })
}

async function commitNotes() {
  if (notesDraft.value !== sheet.value.notes) await patch({ notes: notesDraft.value })
}
</script>

<template>
  <!-- Mutations -->
  <div class="section">
    <div class="section-title">
      {{ st('mutations') }}
      <q-badge v-if="sheet.mutations.length > 0" color="lime-9" dense>
        {{ st('thresholdsReached', { n: sheet.mutations.length }) }}
      </q-badge>
    </div>
    <div class="mutations-grid">
      <div
        v-for="(def, key) in MUTATIONS" :key="key"
        class="mutation-chip"
        :class="{ active: sheet.mutations.includes(key as MutationKey), clickable: canEdit }"
        :style="sheet.mutations.includes(key as MutationKey) ? {
          background: def.color + '22',
          borderColor: def.color + '88',
          color: def.color,
        } : {}"
        @click="toggleMutation(key as MutationKey)"
      >
        <q-icon :name="def.icon" size="14px" />
        <span>{{ st(`mutationDefs.${key}.label`) }}</span>
        <q-tooltip v-if="sheet.mutations.includes(key as MutationKey)">
          <strong>{{ st(`mutationDefs.${key}.label`) }}</strong><br>
          ✓ {{ st(`mutationDefs.${key}.bonus`) }}<br>
          ✗ {{ st(`mutationDefs.${key}.malus`) }}
        </q-tooltip>
      </div>
    </div>
  </div>

  <!-- Techniques -->
  <div class="section">
    <div class="section-title">
      {{ st('techniquesTitle') }}
      <q-badge v-if="sheet.techniques.length > 0" color="deep-orange-9" dense>
        {{ st('techniquesAcquired', { n: sheet.techniques.length }, sheet.techniques.length) }}
      </q-badge>
    </div>
    <div class="techniques-list">
      <div
        v-for="(def, key) in TECHNIQUES" :key="key"
        class="technique-row"
        :class="{ active: sheet.techniques.includes(key as TechniqueKey), clickable: canEdit }"
        @click="toggleTechnique(key as TechniqueKey)"
      >
        <q-icon :name="def.icon" size="16px" class="tech-icon" />
        <div class="tech-info">
          <span class="tech-name">{{ st(`techniqueDefs.${key}.label`) }}</span>
          <span v-if="sheet.techniques.includes(key as TechniqueKey)" class="tech-desc">
            {{ st(`techniqueDefs.${key}.desc`) }}
          </span>
        </div>
        <q-icon v-if="sheet.techniques.includes(key as TechniqueKey)"
          name="mdi-check-circle" size="14px" color="deep-orange-4" />
      </div>
    </div>
  </div>

  <!-- Notes -->
  <div class="section">
    <div class="section-title">{{ st('notes') }}</div>
    <q-input
      v-if="canEdit"
      v-model="notesDraft"
      type="textarea" dense outlined dark
      autogrow :placeholder="st('notesPlaceholder')" :aria-label="st('notes')"
      class="notes-input"
      @blur="commitNotes"
    />
    <div v-else-if="sheet.notes" class="notes-readonly">{{ sheet.notes }}</div>
    <div v-else class="empty-text">{{ st('noNotes') }}</div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.mutations-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.mutation-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  background: var(--sh-surface);
  font-size: 11px;
  font-weight: 500;
  color: var(--sh-ink-faint);
  transition: all 0.2s;

  &.active { font-weight: 600; }
  &.clickable { cursor: pointer; &:hover { background: rgba(255,255,255,0.08); } }
}
.techniques-list { display: flex; flex-direction: column; gap: 4px; }
.technique-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid transparent;
  transition: all 0.15s;

  &.active {
    background: rgba(255, 87, 34, 0.08);
    border-color: rgba(255, 87, 34, 0.2);
  }

  &.clickable { cursor: pointer; &:hover { background: rgba(255,87,34,0.06); } }
}
.tech-icon { color: #ff7043; margin-top: 1px; flex-shrink: 0; }
.tech-info { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.tech-name { font-size: 12px; font-weight: 600; }
.tech-desc { font-size: 11px; color: var(--sh-ink-muted); }
.notes-input { font-size: 12px; }
.notes-readonly {
  font-size: 12px;
  color: var(--sh-ink-muted);
  white-space: pre-wrap;
  padding: 8px;
  border-radius: 6px;
  background: var(--sh-surface);
}
</style>
