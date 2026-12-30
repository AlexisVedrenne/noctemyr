<script setup lang="ts">
import { ref } from 'vue'
import GenericAbilityForm from '../GenericAbilityForm.vue'
import { LIMITS, newId, type GenericAbility } from '../types'
import { injectSheet } from './sheetContext'

/** Abilities: cards that open on their description, optional roll. */
const { t, sheet, canEdit, campaignId, patch, sendRoll } = injectSheet()

const editing = ref<GenericAbility | null>(null)
const openAbilities = ref(new Set<string>())
function toggleAbility(id: string) {
  const s = new Set(openAbilities.value)
  if (s.has(id)) s.delete(id); else s.add(id)
  openAbilities.value = s
}

async function saveAbility(a: GenericAbility) {
  const list = sheet.value.abilities.some((x) => x.id === a.id)
    ? sheet.value.abilities.map((x) => (x.id === a.id ? a : x))
    : [...sheet.value.abilities, a]
  await patch({ abilities: list })
  editing.value = null
}
function removeAbility(id: string) {
  void patch({ abilities: sheet.value.abilities.filter((a) => a.id !== id) })
}
</script>

<template>
  <section v-if="canEdit || sheet.abilities.length" class="g-group">
    <h3 class="g-title">
      <span>{{ t('game.genericSheet.abilities') }}</span>
      <q-btn
        v-if="canEdit && !editing && sheet.abilities.length < LIMITS.abilities"
        flat dense no-caps size="sm" icon="add" class="g-title-btn" :label="t('game.genericSheet.addAbility')"
        @click="editing = { id: newId('a'), name: '', description: '', roll: '' }"
      />
    </h3>
    <ul class="g-abilities">
      <li v-if="editing && !sheet.abilities.some((a) => a.id === editing?.id)" class="g-ability g-ability--edit">
        <GenericAbilityForm :ability="editing" @save="saveAbility" @cancel="editing = null" />
      </li>
      <li v-for="a in sheet.abilities" :key="a.id" class="g-ability" :class="{ 'g-ability--open': openAbilities.has(a.id) }">
        <GenericAbilityForm v-if="editing?.id === a.id" :ability="editing" @save="saveAbility" @cancel="editing = null" />
        <template v-else>
          <div class="g-ability-head">
            <button
              type="button" class="g-ability-toggle" :aria-expanded="a.description ? openAbilities.has(a.id) : undefined"
              :disabled="!a.description" @click="toggleAbility(a.id)"
            >
              <q-icon v-if="a.description" name="mdi-chevron-right" size="16px" class="g-chevron" />
              <span class="g-ability-name">{{ a.name }}</span>
            </button>
            <q-btn
              v-if="a.roll" flat dense no-caps size="sm" icon="mdi-dice-multiple-outline" class="g-ability-roll"
              :label="a.roll" :disable="!campaignId"
              :aria-label="t('game.genericSheet.rollAbility', { name: a.name, roll: a.roll })"
              :data-shortcut="`ability.${a.id}`"
              @click="sendRoll(`${a.roll} [${a.name}]`)"
            />
            <div v-if="canEdit" class="g-ability-acts">
              <q-btn flat round dense size="xs" icon="mdi-pencil-outline" :aria-label="t('game.genericSheet.editAbility', { name: a.name })" @click="editing = { ...a }" />
              <q-btn flat round dense size="xs" icon="mdi-delete-outline" :aria-label="t('game.genericSheet.removeAbility', { name: a.name })" @click="removeAbility(a.id)" />
            </div>
          </div>
          <p v-if="a.description && openAbilities.has(a.id)" class="g-ability-desc">{{ a.description }}</p>
        </template>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.g-title-btn { order: 3; color: var(--sh-accent) !important; }
.g-abilities { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.g-ability {
  padding: 6px 8px; border: 1px solid var(--sh-line); border-left: 3px solid var(--g-gold-line); border-radius: 6px;
  background: var(--sh-surface);
}
.g-ability--edit { padding: 8px 10px; }
.g-ability-head { display: flex; align-items: center; gap: 6px; }
.g-ability-toggle {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; padding: 2px 0;
  border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.g-ability-toggle:disabled { cursor: default; padding-left: 4px; color: inherit; opacity: 1; }
.g-ability-toggle:focus-visible { outline: 2px solid var(--sh-accent); }
.g-chevron { color: var(--sh-ink-faint); transition: transform 0.2s var(--sg-ease, ease); }
.g-ability--open .g-chevron { transform: rotate(90deg); color: var(--sh-accent); }
.g-ability-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.g-ability-roll { color: var(--sh-accent) !important; font-family: var(--font-mono, monospace); }
.g-ability-acts { display: flex; opacity: 0; transition: opacity 0.15s; }
.g-ability:hover .g-ability-acts, .g-ability:focus-within .g-ability-acts { opacity: 1; }
.g-ability-desc { margin: 6px 0 2px 20px; font-size: 0.8125rem; line-height: 1.5; color: var(--sh-ink-muted); white-space: pre-wrap; }
/* Touch: the hover-only buttons stay visible. */
@media (hover: none) {
  .g-ability-acts { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .g-chevron { transition: none; }
}
</style>
