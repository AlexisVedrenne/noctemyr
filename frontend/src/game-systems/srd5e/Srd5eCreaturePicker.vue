<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--wide crp" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="st('cr.pickerTitle')" :subtitle="st('cr.pickerSub')" :title-id="titleId" icon="mdi-paw" @close="onDialogCancel" />
      <div class="seuil-dialog-body crp-body">
        <div class="crp-list">
          <q-input v-model="search" dense outlined dark clearable autofocus :label="st('cr.search')">
            <template #prepend><q-icon name="search" /></template>
          </q-input>
          <div class="crp-filters" role="group" :aria-label="st('cr.crFilter')">
            <button v-for="(b, i) in CR_BANDS" :key="i" type="button" :class="{ on: band === i }" @click="band = band === i ? null : i">{{ st('cr.crShort') }} {{ b.label }}</button>
          </div>
          <q-select v-model="type" :options="typeOptions" emit-value map-options dense outlined dark clearable :label="st('cr.type')" />
          <p class="crp-count">{{ st('cr.count', { n: list.length }) }}</p>
          <ul class="crp-items">
            <li v-for="k in list" :key="k">
              <button type="button" class="crp-item" :class="{ on: selected === k }" :aria-pressed="selected === k" @click="selected = k">
                <span class="crp-name">{{ creatureName(k) }}</span>
                <small>{{ st('cr.crShort') }} {{ CREATURES[k]!.cr }} · {{ st(`cr.types.${CREATURES[k]!.t}`) }} · {{ CREATURES[k]!.s.map((x) => st(`cr.sizes.${x}`)).join(' / ') }}</small>
              </button>
            </li>
          </ul>
        </div>
        <div class="crp-preview">
          <div v-if="selected" class="crp-paper"><Srd5eStatBlock :creature="selected" /></div>
          <p v-else class="crp-empty">{{ st('cr.pickOne') }}</p>
        </div>
      </div>
      <div class="seuil-dialog-foot crp-foot">
        <q-toggle v-model="rollHp" dense :label="st('cr.rollHp')" />
        <span v-if="error" class="crp-error">{{ error }}</span>
        <span v-else-if="added" class="crp-added">{{ st('cr.added', { name: added }) }}</span>
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="st('cr.close')" @click="onDialogCancel" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" :label="st('cr.add')" :disable="!selected || saving" :loading="saving" @click="add" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
// Catalog of the SRD creatures for the GM (Actors panel): search by name, Challenge Rating, type; the stat block in
// preview; "Add" creates a character of the campaign (type "Creature"), one sheet per token (5 goblins = 5 sheets),
// token size from the creature's size, Hit Points average or rolled for each token.
import { computed, ref } from 'vue'
import { useDialogPluginComponent } from 'quasar'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { CharacterStore } from 'src/stores/character'
import { CharacterTypeStore } from 'src/stores/characterType'
import type { CharacterDto } from 'src/interfaces/api/world/characterDto'
import { apiErrorMessage } from 'src/plugin/apiError'
import { saveSheet } from '../core/sheetAccess'
import { useSystemI18n } from '../core/useSystemI18n'
import { CREATURES, CREATURE_KEYS, CREATURE_TYPES, crValue, type CreatureSize } from './creatures'
import { useCreatureTexts } from './texts'
import Srd5eStatBlock from './Srd5eStatBlock.vue'

const props = defineProps<{ campaignId: string; folderId?: string | null }>()
defineEmits([...useDialogPluginComponent.emits])
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent()
const { st } = useSystemI18n('srd5e')
const { creatureName } = useCreatureTexts()
const characterStore = CharacterStore()
const typeStore = CharacterTypeStore()
const titleId = `crp-${Math.random().toString(36).slice(2, 8)}`

const CR_BANDS = [
  { label: '0–1', min: 0, max: 1 }, { label: '2–4', min: 2, max: 4 }, { label: '5–10', min: 5, max: 10 },
  { label: '11–16', min: 11, max: 16 }, { label: '17+', min: 17, max: 99 },
]
const search = ref<string | null>('')
const band = ref<number | null>(null)
const type = ref<string | null>(null)
const selected = ref<string | null>(null)
const rollHp = ref(false)
const saving = ref(false)
const error = ref('')
const added = ref('')
const typeOptions = computed(() => CREATURE_TYPES.map((t) => ({ value: t, label: st(`cr.types.${t}`) })))
const norm = (x: string) => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const list = computed(() => {
  const q = norm((search.value ?? '').trim())
  const b = band.value != null ? CR_BANDS[band.value]! : null
  return CREATURE_KEYS.filter((k) => {
    const m = CREATURES[k]!
    const cr = crValue(m.cr)
    return (!q || norm(creatureName(k)).includes(q)) && (!b || (cr >= b.min && cr <= b.max)) && (!type.value || m.t === type.value)
  }).sort((a, b) => crValue(CREATURES[a]!.cr) - crValue(CREATURES[b]!.cr) || creatureName(a).localeCompare(creatureName(b)))
})

/** Token size in cells: Large 2, Huge 3, Gargantuan 4. */
const CELLS: Record<CreatureSize, number> = { T: 1, S: 1, M: 1, L: 2, H: 3, G: 4 }
/** The account's "Creature" type, else an NPC type, else the first one. */
function creatureType() {
  const types = typeStore.campaignTypes
  return types.find((t) => /cr[ée]ature/i.test(t.name ?? '')) ?? types.find((t) => /pnj|npc/i.test(t.name ?? '')) ?? types[0] ?? null
}

async function add() {
  const key = selected.value
  const ty = creatureType()
  if (!key) return
  if (!ty) { error.value = st('cr.noType'); return }
  error.value = ''
  saving.value = true
  try {
    const name = creatureName(key)
    const payload = {
      name, type: { id: ty.id }, folderId: props.folderId ?? null, mediaFileId: null,
      campaign: { id: props.campaignId }, inventory: '', tokens: [],
    } as unknown as CharacterDto
    const created = await characterStore.createCharacter(payload, props.campaignId)
    const full = characterStore.getCharacters.find((c) => c.id === created.id) ?? created
    const cells = CELLS[CREATURES[key]!.s[0] ?? 'M']
    await characterStore.updateCharacter({ ...full, tokensShareSheet: false, tokenWidthCells: cells, tokenHeightCells: cells } as CharacterDto, props.campaignId)
    await saveSheet({ characterId: created.id }, { monster: key, rollHp: rollHp.value, created: true })
    added.value = name
  } catch (e: unknown) {
    error.value = apiErrorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.crp { width: min(1100px, 96vw); }
.crp-body { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: 14px; min-height: 60vh; }
.crp-list { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.crp-filters { display: flex; flex-wrap: wrap; gap: 4px; }
.crp-filters button { padding: 3px 9px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.2); background: transparent; color: inherit; cursor: pointer; font-size: 0.76rem; }
.crp-filters button.on { border-color: var(--q-primary); color: var(--q-primary); }
.crp-count { margin: 0; font-size: 0.76rem; opacity: 0.75; }
.crp-items { list-style: none; margin: 0; padding: 0; overflow-y: auto; max-height: 52vh; display: flex; flex-direction: column; gap: 3px; }
.crp-item { width: 100%; text-align: left; display: flex; flex-direction: column; padding: 6px 9px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.1); background: transparent; color: inherit; cursor: pointer; }
.crp-item.on { border-color: var(--q-primary); }
.crp-item small { opacity: 0.7; font-size: 0.72rem; }
.crp-name { font-size: 0.88rem; }
.crp-preview { min-height: 0; overflow-y: auto; max-height: 64vh; }
/* The stat block on parchment, as on the sheet. */
.crp-paper { --ink: #2b1d10; --crimson: #7a1f12; --gold: #b8862b; --line: #c9b38a; --seal: #f6ecd5; --good: #3f7a3a; --bad: #a33;
  background: #efe2c3; color: #2b1d10; border-radius: 10px; padding: 14px 16px; }
.crp-empty { opacity: 0.7; padding: 20px; }
.crp-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.crp-foot .q-toggle { margin-right: auto; }
.crp-error { color: #e8a87c; font-size: 0.82rem; }
.crp-added { color: var(--q-primary); font-size: 0.82rem; }
@media (max-width: 720px) { .crp-body { grid-template-columns: 1fr; } }
</style>
