<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { Srd5eFeature } from '../types'
import { injectSheet } from './sheetContext'

/** Features typed by hand: text, uses, when they come back. */
const { s, st, canEdit, patch } = injectSheet()

const emptyFeature = (): Srd5eFeature => ({ id: '', name: '', text: '', usesMax: 0, used: 0, recharge: null })
const featureDraft = reactive<Srd5eFeature>(emptyFeature())
const featureFormOpen = ref(false)
const openFeatures = ref<Record<string, boolean>>({})
const rechargeOptions = computed(() => [
  { value: null, label: st('recharge.none') }, { value: 'short', label: st('recharge.short') }, { value: 'long', label: st('recharge.long') },
])
function openFeature(f?: Srd5eFeature) {
  Object.assign(featureDraft, f ? { ...f } : emptyFeature())
  featureFormOpen.value = true
}
async function saveFeature() {
  if (!featureDraft.name.trim()) return
  const item = { ...featureDraft, name: featureDraft.name.trim(), id: featureDraft.id || crypto.randomUUID(), used: Math.min(featureDraft.used, featureDraft.usesMax) }
  const list = featureDraft.id ? s.value.features.map((f) => (f.id === featureDraft.id ? item : f)) : [...s.value.features, item]
  featureFormOpen.value = false
  await patch({ features: list })
}
const removeFeature = (id: string) => patch({ features: s.value.features.filter((f) => f.id !== id) })
const toggleUse = (f: Srd5eFeature, pip: number) =>
  patch({ features: s.value.features.map((x) => (x.id === f.id ? { ...x, used: pip < x.used ? pip : pip + 1 } : x)) })
</script>

<template>
  <div>
    <div class="p5-rule"><span>{{ st('ft.otherFeatures') }}</span></div>
    <p v-if="!s.features.length" class="p5-faint">{{ st('noFeatures') }}</p>
    <div v-for="f in s.features" :key="f.id" class="p5-feat">
      <div class="p5-feat-head">
        <button type="button" class="p5-feat-name" :aria-expanded="!!openFeatures[f.id]" @click="openFeatures[f.id] = !openFeatures[f.id]">
          <q-icon :name="openFeatures[f.id] ? 'expand_less' : 'expand_more'" size="16px" />{{ f.name }}
        </button>
        <span v-if="f.usesMax" class="p5-uses">
          <button v-for="p in f.usesMax" :key="p" type="button" :class="{ used: p <= f.used }" :disabled="!canEdit" :aria-label="st('useFeature', { name: f.name })" @click="toggleUse(f, p - 1)" />
        </span>
        <span v-if="f.recharge" class="p5-badge" :class="f.recharge">{{ st(`recharge.${f.recharge}`) }}</span>
        <template v-if="canEdit">
          <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: f.name })" @click="openFeature(f)" />
          <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: f.name })" @click="removeFeature(f.id)" />
        </template>
      </div>
      <p v-if="openFeatures[f.id] && f.text" class="p5-feat-text">{{ f.text }}</p>
    </div>
    <button v-if="canEdit && !featureFormOpen" type="button" class="p5-add" @click="openFeature()"><q-icon name="add" />{{ st('addFeature') }}</button>
    <q-form v-if="featureFormOpen" class="p5-form" @submit.prevent="saveFeature">
      <q-input v-model="featureDraft.name" dense outlined autofocus :label="st('featureName')" />
      <q-input v-model="featureDraft.text" type="textarea" autogrow dense outlined :label="st('featureText')" />
      <q-input v-model.number="featureDraft.usesMax" type="number" min="0" max="99" dense outlined :label="st('featureUses')" />
      <q-select v-model="featureDraft.recharge" :options="rechargeOptions" emit-value map-options dense outlined :label="st('featureRecharge')" />
      <div class="p5-form-foot">
        <q-btn flat dense no-caps :label="st('cancel')" @click="featureFormOpen = false" />
        <q-btn unelevated dense no-caps class="p5-ok" type="submit" :label="st('saveBtn')" :disable="!featureDraft.name.trim()" />
      </div>
    </q-form>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>
<style scoped src="./forms.css"></style>

<style scoped>
.p5-feat-name { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
.p5-feat { padding: 8px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); margin-bottom: 8px; }
.p5-feat-head { display: flex; align-items: center; gap: 8px; }
.p5-feat-name { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 2px; border: 0; background: none; padding: 0; font-size: 1rem; text-align: left; cursor: pointer; }
.p5-feat-text { margin: 5px 0 0; font-size: 0.78rem; color: var(--ink-2); white-space: pre-wrap; }
.p5-uses { display: inline-flex; gap: 4px; }
.p5-uses button { width: 12px; height: 12px; padding: 0; border-radius: 50%; background: var(--gold); border: 1px solid var(--gold); }
.p5-uses button:not(:disabled) { cursor: pointer; }
.p5-uses button.used { background: transparent; border-color: var(--ink-3); }
.p5-badge { font-size: 0.6rem; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--gold); color: var(--ink-2); white-space: nowrap; }
.p5-badge.long { background: var(--ink); color: var(--paper); border-color: transparent; }
</style>
