<template>
  <form v-if="draft" class="gab-form" @submit.prevent="submit" @keydown.esc.stop.prevent="emit('cancel')">
    <input ref="nameEl" v-model="draft.name" class="gab-input" :maxlength="LIMITS.abilityName" :placeholder="t('game.genericSheet.abilityName')" :aria-label="t('game.genericSheet.abilityName')" />
    <input
      v-model="draft.roll" class="gab-input gab-roll" maxlength="20"
      :placeholder="t('game.genericSheet.abilityRoll')" :aria-label="t('game.genericSheet.abilityRoll')"
      :aria-invalid="rollError ? 'true' : undefined"
    />
    <textarea v-model="draft.description" class="gab-input gab-desc" rows="3" :maxlength="LIMITS.description" :placeholder="t('game.genericSheet.abilityDesc')" :aria-label="t('game.genericSheet.abilityDesc')" />
    <p v-if="rollError" class="gab-error" role="alert">{{ t('game.genericSheet.rollInvalid') }}</p>
    <div class="gab-actions">
      <q-btn flat dense no-caps :label="t('common.cancel')" @click="emit('cancel')" />
      <q-btn unelevated dense no-caps color="primary" text-color="dark" type="submit" :disable="!draft.name.trim()" :label="t('game.genericSheet.save')" />
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { LIMITS, validRoll, type GenericAbility } from './types'

/** Edits one ability of the generic sheet (name, optional roll, description); Escape cancels. */
const props = defineProps<{ ability: GenericAbility | null }>()
const emit = defineEmits<{ save: [ability: GenericAbility]; cancel: [] }>()
const { t } = useI18n()

const draft = ref<GenericAbility | null>(props.ability ? { ...props.ability } : null)
watch(() => props.ability?.id, () => { draft.value = props.ability ? { ...props.ability } : null })
const nameEl = ref<HTMLInputElement | null>(null)
onMounted(() => nameEl.value?.focus())

const rollError = computed(() => !!draft.value?.roll.trim() && !validRoll(draft.value.roll))

function submit() {
  const d = draft.value
  if (!d || !d.name.trim() || rollError.value) return
  emit('save', { ...d, name: d.name.trim(), roll: d.roll.replace(/\s+/g, '').toLowerCase() })
}
</script>

<style scoped>
.gab-form { display: flex; flex-direction: column; gap: 6px; }
.gab-input {
  width: 100%; padding: 6px 8px; border: 1px solid var(--sh-line); border-radius: 4px;
  background: transparent; color: var(--sh-ink); font: inherit; font-size: 0.8125rem;
}
.gab-input:focus { outline: none; border-color: var(--sh-accent); }
.gab-input[aria-invalid="true"] { border-color: #f87171; }
.gab-roll { font-family: var(--font-mono, monospace); }
.gab-desc { resize: vertical; }
.gab-error { margin: 0; font-size: 0.75rem; color: #fca5a5; }
.gab-actions { display: flex; justify-content: flex-end; gap: 6px; }
</style>
