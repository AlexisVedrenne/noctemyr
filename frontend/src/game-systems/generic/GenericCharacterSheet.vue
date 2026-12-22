<template>
  <div class="gsheet">
    <!-- Gauges: HP, the GM's gauges, defense -->
    <section class="g-res" :aria-label="t('game.genericSheet.gauges')">
      <div v-for="res in resources" :key="res.key" class="g-res-row" :class="{ 'g-res-row--compact': compact }">
        <span class="g-res-label" :style="{ color: res.color }">{{ res.name }}</span>
        <q-btn
          v-if="canEdit" flat round dense size="xs" icon="remove" class="g-adj"
          :aria-label="t('game.characterSheet.resLess', { res: res.name })"
          :disable="res.current <= 0"
          @click="adjust(res.key, -1)"
        />
        <div class="g-track" role="meter" :aria-label="res.name" :aria-valuenow="res.current" :aria-valuemin="0" :aria-valuemax="res.max">
          <div class="g-fill" :style="{ width: `${percent(res)}%`, background: res.color }" />
        </div>
        <span class="g-nums">
          <span class="g-cur">{{ res.current }}</span><span class="g-sep">/</span>
          <span class="g-max" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined">{{ res.max }}
            <q-popup-edit
              v-if="canEdit" v-slot="scope" :model-value="res.max"
              @save="(v: unknown) => setMax(res.key, Number(v))"
            >
              <q-input v-model.number="scope.value" type="number" min="1" :max="VALUE_MAX" dense autofocus outlined :label="t('game.genericSheet.max', { res: res.name })" @keyup.enter="scope.set" />
            </q-popup-edit>
          </span>
        </span>
        <q-btn
          v-if="canEdit" flat round dense size="xs" icon="add" class="g-adj"
          :aria-label="t('game.characterSheet.resMore', { res: res.name })"
          :disable="res.current >= res.max"
          @click="adjust(res.key, +1)"
        />
      </div>
      <div v-if="config.defense.enabled" class="g-defense">
        <q-icon name="mdi-shield-outline" size="16px" />
        <span class="g-defense-name">{{ config.defense.name }}</span>
        <span class="g-defense-val" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined">{{ sheet.defense }}
          <q-popup-edit v-if="canEdit" v-slot="scope" :model-value="sheet.defense" @save="(v: unknown) => patch({ defense: Number(v) })">
            <q-input v-model.number="scope.value" type="number" dense autofocus outlined :label="config.defense.name" @keyup.enter="scope.set" />
          </q-popup-edit>
        </span>
      </div>
    </section>

    <template v-if="!compact">
      <p v-if="!config.groups.some((g) => g.stats.length)" class="g-empty">{{ t('game.genericSheet.noStats') }}</p>

      <!-- The GM's groups of stats: click = roll -->
      <section v-for="group in config.groups" :key="group.id" class="g-group">
        <h3 class="g-title">{{ group.name }}</h3>
        <div class="g-grid">
          <div v-for="stat in group.stats" :key="stat.id" class="g-stat">
            <button
              type="button" class="g-stat-roll" :disabled="!campaignId"
              :aria-label="t('game.genericSheet.rollStat', { name: stat.name, value: statValue(sheet, stat) })"
              @click="roll(statValue(sheet, stat), stat.name)"
            >
              <span class="g-stat-name">{{ stat.name }}</span>
              <span class="g-stat-val">{{ statValue(sheet, stat) }}</span>
              <q-icon v-if="campaignId" name="mdi-dice-d20" size="12px" class="g-dice-hint" />
            </button>
            <div v-if="canEdit" class="g-stat-adj">
              <q-btn flat round dense size="xs" icon="remove" :aria-label="t('game.genericSheet.less', { name: stat.name })" @click="setValue(stat.id, statValue(sheet, stat) - 1)" />
              <q-btn flat round dense size="xs" icon="add" :aria-label="t('game.genericSheet.more', { name: stat.name })" @click="setValue(stat.id, statValue(sheet, stat) + 1)" />
            </div>
          </div>
        </div>
      </section>

      <!-- Lines of this character only -->
      <section v-if="canEdit || sheet.extras.length" class="g-group">
        <h3 class="g-title">{{ t('game.genericSheet.extras') }}</h3>
        <ul class="g-lines">
          <li v-for="x in sheet.extras" :key="x.id" class="g-line">
            <button type="button" class="g-line-roll" :disabled="!campaignId" :aria-label="t('game.genericSheet.rollStat', { name: x.name, value: x.value })" @click="roll(x.value, x.name)">
              <q-icon name="mdi-dice-d20" size="14px" />
            </button>
            <span class="g-line-name">{{ x.name }}</span>
            <template v-if="canEdit">
              <q-btn flat round dense size="xs" icon="remove" :aria-label="t('game.genericSheet.less', { name: x.name })" @click="setExtra(x.id, x.value - 1)" />
              <span class="g-line-val">{{ x.value }}</span>
              <q-btn flat round dense size="xs" icon="add" :aria-label="t('game.genericSheet.more', { name: x.name })" @click="setExtra(x.id, x.value + 1)" />
              <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="t('game.genericSheet.removeLine', { name: x.name })" @click="removeExtra(x.id)" />
            </template>
            <span v-else class="g-line-val">{{ x.value }}</span>
          </li>
        </ul>
        <form v-if="canEdit && sheet.extras.length < LIMITS.extras" class="g-add" @submit.prevent="addExtra">
          <input v-model="newExtra" class="g-input" :maxlength="LIMITS.name" :placeholder="t('game.genericSheet.extraName')" :aria-label="t('game.genericSheet.extraName')" />
          <q-btn flat dense no-caps icon="add" type="submit" :disable="!newExtra.trim()" :label="t('game.genericSheet.addLine')" />
        </form>
      </section>

      <!-- Abilities: name, description, optional roll -->
      <section v-if="canEdit || sheet.abilities.length" class="g-group">
        <h3 class="g-title">{{ t('game.genericSheet.abilities') }}</h3>
        <ul class="g-abilities">
          <li v-for="a in sheet.abilities" :key="a.id" class="g-ability">
            <template v-if="editing?.id === a.id">
              <GenericAbilityForm :ability="editing" @save="saveAbility" @cancel="editing = null" />
            </template>
            <template v-else>
              <div class="g-ability-head">
                <span class="g-ability-name">{{ a.name }}</span>
                <q-btn
                  v-if="a.roll" flat dense no-caps size="sm" icon="mdi-dice-multiple-outline" class="g-ability-roll"
                  :label="a.roll" :disable="!campaignId"
                  :aria-label="t('game.genericSheet.rollAbility', { name: a.name, roll: a.roll })"
                  @click="sendRoll(`${a.roll} [${a.name}]`)"
                />
                <template v-if="canEdit">
                  <q-btn flat round dense size="xs" icon="mdi-pencil-outline" :aria-label="t('game.genericSheet.editAbility', { name: a.name })" @click="editing = { ...a }" />
                  <q-btn flat round dense size="xs" icon="mdi-delete-outline" :aria-label="t('game.genericSheet.removeAbility', { name: a.name })" @click="removeAbility(a.id)" />
                </template>
              </div>
              <p v-if="a.description" class="g-ability-desc">{{ a.description }}</p>
            </template>
          </li>
          <li v-if="editing && !sheet.abilities.some((a) => a.id === editing?.id)" class="g-ability">
            <GenericAbilityForm :ability="editing" @save="saveAbility" @cancel="editing = null" />
          </li>
        </ul>
        <q-btn
          v-if="canEdit && !editing && sheet.abilities.length < LIMITS.abilities"
          flat dense no-caps icon="add" :label="t('game.genericSheet.addAbility')"
          @click="editing = { id: newId('a'), name: '', description: '', roll: '' }"
        />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { saveSheet } from 'src/game-systems/core/sheetAccess'
import notify from 'src/plugin/notify'
import { apiErrorMessage } from 'src/plugin/apiError'
import { ChatStore } from 'src/stores/chat'
import { CampaignStore } from 'src/stores/campaign'
import type { CombatTarget } from 'src/game-systems/combatTypes'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import GenericAbilityForm from './GenericAbilityForm.vue'
import {
  LIMITS, VALUE_MAX, VALUE_MIN, clamp, gaugeOf, newId, parseConfig, parseSheet, rollFor, statValue,
  type GenericAbility, type GenericSheet,
} from './types'

/** Sheet of the generic system: the GM's stats (campaign settings), the character's own lines, gauges, abilities. */
const props = defineProps<{
  characterId: string
  tokenId?: string | null | undefined
  inCombat: boolean | undefined
  target?: CombatTarget | null
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId?: string | null
  authorId?: string | null
  compact?: boolean
}>()

const emit = defineEmits<{
  (e: 'updated', sheetData: string): void
  (e: 'summary', summary: SheetSummary): void
}>()

const { t } = useI18n()
const chatStore = ChatStore()
const campaignStore = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const config = computed(() => parseConfig(campaignStore.currentCampaign?.gameSystemConfig))
const sheet = ref<GenericSheet>(parseSheet(props.sheetData))
watch(() => props.sheetData, (v) => { sheet.value = parseSheet(v) })

const newExtra = ref('')
const editing = ref<GenericAbility | null>(null)

interface Res { key: string; name: string; color: string; current: number; max: number }
const HP_COLOR = '#ef4444'
const resources = computed<Res[]>(() => [
  { key: 'hp', name: t('game.genericSheet.hp'), color: HP_COLOR, current: sheet.value.pvCurrent, max: sheet.value.pvMax },
  ...config.value.gauges.map((g) => ({ key: g.id, name: g.name, color: g.color, ...gaugeOf(sheet.value, g) })),
])

const summary = computed<SheetSummary>(() => ({
  resources: resources.value.map((r) => ({ key: r.key, current: r.current, max: r.max, color: r.key === 'hp' ? 'hp' as const : 'default' as const })),
}))
watch(summary, (s) => emit('summary', s), { immediate: true })

const percent = (r: Res) => (r.max > 0 ? Math.round((r.current / r.max) * 100) : 0)

// ── Changes (the server checks and clamps; values and gauges merge key by key) ──

async function patch(data: Record<string, unknown>) {
  try {
    const sheetData = await saveSheet({ characterId: props.characterId, tokenId: props.tokenId }, data)
    if (sheetData) { sheet.value = parseSheet(sheetData); emit('updated', sheetData) }
  } catch (e) {
    notify.errorNotify(t('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) }))
  }
}

function adjust(key: string, delta: number) {
  const res = resources.value.find((r) => r.key === key)
  if (!res) return
  const current = clamp(res.current + delta, 0, res.max)
  if (key === 'hp') void patch({ pvCurrent: current })
  else void patch({ gauges: { [key]: { current, max: res.max } } })
}

function setMax(key: string, value: number) {
  if (!Number.isFinite(value)) return
  const max = clamp(Math.round(value), 1, VALUE_MAX)
  const res = resources.value.find((r) => r.key === key)
  if (key === 'hp') void patch({ pvMax: max, pvCurrent: Math.min(sheet.value.pvCurrent, max) })
  else void patch({ gauges: { [key]: { current: Math.min(res?.current ?? max, max), max } } })
}

const setValue = (id: string, v: number) => patch({ values: { [id]: clamp(v, VALUE_MIN, VALUE_MAX) } })

function setExtra(id: string, value: number) {
  void patch({ extras: sheet.value.extras.map((x) => (x.id === id ? { ...x, value: clamp(value, VALUE_MIN, VALUE_MAX) } : x)) })
}
function removeExtra(id: string) {
  void patch({ extras: sheet.value.extras.filter((x) => x.id !== id) })
}
function addExtra() {
  const name = newExtra.value.trim()
  if (!name) return
  void patch({ extras: [...sheet.value.extras, { id: newId('x'), name, value: 0 }] })
  newExtra.value = ''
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

// ── Chat rolls (the GM's are secret, like the other sheets) ─────────────────

async function sendRoll(formulaWithLabel: string) {
  if (!props.campaignId) return
  const prefix = isMJ.value ? '/sr' : '/r'
  await chatStore.sendMessage(`${prefix} ${formulaWithLabel}`, props.campaignId, props.authorId)
}
const roll = (value: number, label: string) => sendRoll(rollFor(config.value, value, label))
</script>

<style scoped>
.gsheet {
  color: var(--sh-ink); font-family: var(--sh-font); padding: 4px;
  /* Flat buttons, the ability form's button and focus take the sheet's accent (the game's old identity is indigo). */
  --color-primary: var(--sh-accent);
  --color-primary-soft: transparent;
  --q-primary: var(--sh-accent);
}
.g-title { font-family: var(--sh-title-font); font-size: 1.05rem; font-weight: 400; line-height: 1.2; color: var(--sh-ink); margin: 12px 2px 8px; }
.g-empty { margin: 12px 2px; font-size: 0.8125rem; color: var(--sh-ink-muted); }

/* Gauges */
.g-res { display: flex; flex-direction: column; gap: 6px; }
.g-res-row { display: flex; align-items: center; gap: 6px; }
.g-res-label { min-width: 64px; max-width: 96px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.g-track { flex: 1; height: 10px; background: var(--sh-line); border-radius: 5px; overflow: hidden; }
.g-res-row--compact .g-track { height: 6px; }
.g-fill { height: 100%; border-radius: 5px; transition: width 300ms ease; }
.g-nums { min-width: 48px; text-align: right; white-space: nowrap; font-size: 0.8125rem; font-weight: 600; }
.g-sep { color: var(--sh-ink-faint); margin: 0 1px; }
.g-max { color: var(--sh-ink-muted); font-weight: 400; font-size: 0.75rem; }
.g-editable { cursor: pointer; border-bottom: 1px dotted var(--sh-ink-faint); }
.g-editable:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }
.g-adj { color: var(--sh-ink-muted) !important; }
.g-adj:hover { color: var(--sh-accent) !important; }
.g-defense {
  display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
  padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--sh-accent) 35%, transparent); border-radius: 6px;
  background: color-mix(in srgb, var(--sh-accent) 8%, transparent); color: var(--sh-accent);
}
.g-defense-name { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); }
.g-defense-val { font-size: 1.05rem; font-weight: 700; }

/* Stats */
.g-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; }
.g-stat { display: flex; flex-direction: column; }
.g-stat-roll {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 8px 6px 6px; border: 1px solid var(--sh-line); border-radius: 8px;
  background: var(--sh-surface); color: inherit; font: inherit; cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.g-stat-roll:disabled { cursor: default; }
.g-stat-roll:not(:disabled):hover { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); background: color-mix(in srgb, var(--sh-accent) 6%, transparent); }
.g-stat-roll:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }
.g-stat-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); }
.g-stat-val { font-size: 1.5rem; font-weight: 600; line-height: 1.1; }
.g-dice-hint { position: absolute; right: 6px; bottom: 5px; opacity: 0; color: var(--sh-accent); transition: opacity 0.15s; }
.g-stat-roll:hover .g-dice-hint, .g-stat-roll:focus-visible .g-dice-hint { opacity: 1; }
.g-stat-adj { display: flex; justify-content: center; gap: 4px; margin-top: 2px; }
.g-stat-adj :deep(.q-btn) { color: var(--sh-ink-muted) !important; }

/* Own lines */
.g-lines { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.g-line { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border: 1px solid var(--sh-line); border-radius: 6px; background: var(--sh-surface); }
.g-line-roll { display: grid; place-items: center; width: 26px; height: 26px; border: none; border-radius: 4px; background: transparent; color: var(--sh-accent); cursor: pointer; }
.g-line-roll:disabled { color: var(--sh-ink-faint); cursor: default; }
.g-line-roll:focus-visible { outline: 2px solid var(--sh-accent); }
.g-line-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; }
.g-line-val { min-width: 2.5em; text-align: center; font-weight: 600; }
.g-add { display: flex; gap: 6px; margin-top: 6px; }
.g-input {
  flex: 1; min-width: 0; padding: 6px 8px; border: 1px solid var(--sh-line); border-radius: 4px;
  background: transparent; color: var(--sh-ink); font: inherit; font-size: 0.8125rem;
}
.g-input:focus { outline: none; border-color: var(--sh-accent); }

/* Abilities */
.g-abilities { list-style: none; margin: 0 0 6px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.g-ability { padding: 8px 10px; border: 1px solid var(--sh-line); border-radius: 6px; background: var(--sh-surface); }
.g-ability-head { display: flex; align-items: center; gap: 6px; }
.g-ability-name { flex: 1; min-width: 0; font-weight: 600; }
.g-ability-roll { color: var(--sh-accent) !important; font-family: var(--font-mono, monospace); }
.g-ability-desc { margin: 4px 0 0; font-size: 0.8125rem; line-height: 1.5; color: var(--sh-ink-muted); white-space: pre-wrap; }

@media (prefers-reduced-motion: reduce) { .g-fill, .g-stat-roll { transition: none; } }
</style>
