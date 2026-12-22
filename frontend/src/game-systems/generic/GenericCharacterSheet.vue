<template>
  <div class="gsheet" :class="{ 'gsheet--compact': compact }">
    <!-- Head: HP and the GM's gauges, the defense in a shield -->
    <section class="g-head" :aria-label="t('game.genericSheet.gauges')">
      <div class="g-res">
        <div v-for="res in resources" :key="res.key" class="g-res-row" :style="{ '--res': res.color }">
          <span class="g-res-label">{{ res.name }}</span>
          <q-btn
            v-if="canEdit" flat round dense size="xs" icon="remove" class="g-adj"
            :aria-label="t('game.characterSheet.resLess', { res: res.name })"
            :disable="res.current <= 0"
            @click="adjust(res.key, -1)"
          />
          <div class="g-track" role="meter" :aria-label="res.name" :aria-valuenow="res.current" :aria-valuemin="0" :aria-valuemax="res.max">
            <div class="g-fill" :style="{ transform: `scaleX(${ratio(res)})` }" />
          </div>
          <q-btn
            v-if="canEdit" flat round dense size="xs" icon="add" class="g-adj"
            :aria-label="t('game.characterSheet.resMore', { res: res.name })"
            :disable="res.current >= res.max"
            @click="adjust(res.key, +1)"
          />
          <span class="g-nums">
            <span class="g-cur">{{ res.current }}</span><span class="g-sep">/</span>
            <span class="g-max" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined" :title="maxTitle(res)">{{ res.max }}
              <!-- A maximum from the GM's formula: the character's adjustment; otherwise the maximum itself -->
              <q-popup-edit
                v-if="canEdit && res.formula" v-slot="scope" :model-value="res.bonus"
                @save="(v: unknown) => setBonus(res.key, Number(v))"
              >
                <div class="g-pop-formula">{{ res.formula }}</div>
                <q-input v-model.number="scope.value" type="number" dense autofocus outlined :label="t('game.genericSheet.adjust', { res: res.name })" @keyup.enter="scope.set" />
              </q-popup-edit>
              <q-popup-edit
                v-else-if="canEdit" v-slot="scope" :model-value="res.max"
                @save="(v: unknown) => setMax(res.key, Number(v))"
              >
                <q-input v-model.number="scope.value" type="number" min="1" :max="VALUE_MAX" dense autofocus outlined :label="t('game.genericSheet.max', { res: res.name })" @keyup.enter="scope.set" />
              </q-popup-edit>
            </span>
          </span>
        </div>
      </div>
      <div v-if="config.defense.enabled" class="g-defense" :title="config.defense.name">
        <span class="g-defense-val" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined" :aria-label="`${config.defense.name} ${sheet.defense}`">{{ sheet.defense }}
          <q-popup-edit v-if="canEdit" v-slot="scope" :model-value="sheet.defense" @save="(v: unknown) => patch({ defense: Number(v) })">
            <q-input v-model.number="scope.value" type="number" dense autofocus outlined :label="config.defense.name" @keyup.enter="scope.set" />
          </q-popup-edit>
        </span>
        <span class="g-defense-name">{{ config.defense.name }}</span>
      </div>
    </section>

    <template v-if="!compact">
      <p v-if="!config.groups.length" class="g-empty">{{ t('game.genericSheet.noStats') }}</p>

      <!-- The GM's groups: the first in medallions, the others in lists. Click = roll. -->
      <section v-for="(group, gi) in config.groups" :key="group.id" class="g-group">
        <h3 class="g-title">
          <span>{{ group.name }}</span>
          <span v-if="modeHint(group)" class="g-title-hint">{{ modeHint(group) }}</span>
        </h3>

        <div v-if="gi === 0" class="g-medals">
          <div v-for="row in rowsOf(group)" :key="row.id" class="g-medal">
            <button
              type="button" class="g-medal-roll" :disabled="!campaignId"
              :title="row.formula"
              :aria-label="t('game.genericSheet.rollStat', { name: row.name, value: row.main })"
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

      <!-- Lines of this character in no group (or in a group the GM removed) -->
      <section v-if="looseExtras.length" class="g-group">
        <h3 class="g-title"><span>{{ t('game.genericSheet.otherLines') }}</span></h3>
        <ul class="g-list">
          <li v-for="row in looseExtras" :key="row.id" class="g-row">
            <button type="button" class="g-row-roll" :disabled="!campaignId" :title="row.formula" :aria-label="t('game.genericSheet.rollStat', { name: row.name, value: row.main })" @click="sendRoll(row.formula)">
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

      <!-- Abilities: cards that open on their description, optional roll -->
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
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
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
  LIMITS, VALUE_MAX, VALUE_MIN, bonusOf, clamp, gaugeOf, hpOf, newId, parseConfig, parseSheet, rollFor, signed, statValue,
  type GenericAbility, type GenericConfig, type GenericGroup, type GenericSheet, type Modifier,
} from './types'

/**
 * Sheet of the generic system: the GM's groups (campaign settings; the first in medallions, the
 * others in lists), the character's own lines in those groups, gauges, defense, abilities.
 * `config` = settings shown instead of the campaign's (live preview of the settings editor: nothing saved).
 */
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
  config?: GenericConfig | null
}>()

const emit = defineEmits<{
  (e: 'updated', sheetData: string): void
  (e: 'summary', summary: SheetSummary): void
}>()

const { t } = useI18n()
const chatStore = ChatStore()
const campaignStore = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const config = computed(() => props.config ?? parseConfig(campaignStore.currentCampaign?.gameSystemConfig))
const sheet = ref<GenericSheet>(parseSheet(props.sheetData))
watch(() => props.sheetData, (v) => { sheet.value = parseSheet(v) })

// ── Gauges ──────────────────────────────────────────────────────────────────

interface Res { key: string; name: string; color: string; current: number; max: number; bonus: number; formula: string | null }
const HP_COLOR = '#ef4444'
const resources = computed<Res[]>(() => [
  { key: 'hp', name: t('game.genericSheet.hp'), color: HP_COLOR, ...hpOf(config.value, sheet.value) },
  ...config.value.gauges.map((g) => ({ key: g.id, name: g.name, color: g.color, ...gaugeOf(sheet.value, g, config.value) })),
])

/** "10 + Constitution × 2 + 4": the GM's formula and the character's adjustment. */
function maxTitle(r: Res): string | undefined {
  if (!r.formula) return undefined
  return r.bonus ? `${r.formula} ${r.bonus > 0 ? '+' : '−'} ${Math.abs(r.bonus)}` : r.formula
}

const summary = computed<SheetSummary>(() => ({
  resources: resources.value.map((r) => ({ key: r.key, current: r.current, max: r.max, color: r.key === 'hp' ? 'hp' as const : 'default' as const })),
}))
watch(summary, (s) => emit('summary', s), { immediate: true })

const ratio = (r: Res) => (r.max > 0 ? clamp(r.current / r.max, 0, 1) : 0)

// ── Rows of a group: its stats, then this character's own lines ─────────────

interface Row {
  id: string; name: string; value: number; own: boolean
  /** Big number: the bonus added to the die, or the value itself (roll under). */
  main: string
  /** The value in small when the big number is a converted bonus; null when they are the same. */
  sub: string | null
  formula: string
}

function makeRow(id: string, name: string, value: number, own: boolean, modifier: Modifier): Row {
  const under = config.value.rollMode === 'under'
  const converted = !under && modifier !== 'value'
  return {
    id, name, value, own,
    main: under ? String(value) : signed(bonusOf(modifier, value)),
    sub: converted ? String(value) : null,
    formula: rollFor(config.value, value, name, modifier),
  }
}

function rowsOf(group: GenericGroup): Row[] {
  return [
    ...group.stats.map((s) => makeRow(s.id, s.name, statValue(sheet.value, s), false, group.modifier)),
    ...sheet.value.extras.filter((x) => x.groupId === group.id).map((x) => makeRow(x.id, x.name, x.value, true, group.modifier)),
  ]
}

const looseExtras = computed(() => {
  const groups = new Set(config.value.groups.map((g) => g.id))
  return sheet.value.extras.filter((x) => !x.groupId || !groups.has(x.groupId)).map((x) => makeRow(x.id, x.name, x.value, true, 'value'))
})

/** "≤ value" in roll-under mode, the modifier's name otherwise (nothing for "as is"). */
function modeHint(group: GenericGroup): string {
  if (config.value.rollMode === 'under') return t('game.genericSheet.hintUnder', { die: `d${config.value.dieSides}` })
  return group.modifier === 'value' ? '' : t(`game.genericSheet.hint_${group.modifier}`)
}

// ── Changes (the server checks and clamps; values and gauges merge key by key) ──

async function patch(data: Record<string, unknown>) {
  if (props.config) return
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
  else void patch({ gauges: { [key]: { current, max: res.max, bonus: res.bonus } } })
}

function setMax(key: string, value: number) {
  if (!Number.isFinite(value)) return
  const max = clamp(Math.round(value), 1, VALUE_MAX)
  const res = resources.value.find((r) => r.key === key)
  if (key === 'hp') void patch({ pvMax: max, pvCurrent: Math.min(sheet.value.pvCurrent, max) })
  else void patch({ gauges: { [key]: { current: Math.min(res?.current ?? max, max), max, bonus: res?.bonus ?? 0 } } })
}

/** The character's adjustment of a maximum from a formula; the server recomputes the maximum. */
function setBonus(key: string, value: number) {
  if (!Number.isFinite(value)) return
  const bonus = clamp(Math.round(value), VALUE_MIN, VALUE_MAX)
  const res = resources.value.find((r) => r.key === key)
  if (!res) return
  const max = res.max - res.bonus + bonus
  if (key === 'hp') void patch({ pvBonus: bonus, pvCurrent: Math.min(res.current, Math.max(1, max)) })
  else void patch({ gauges: { [key]: { current: Math.min(res.current, Math.max(0, max)), max, bonus } } })
}

function setRow(row: Row, value: number) {
  const v = clamp(value, VALUE_MIN, VALUE_MAX)
  if (row.own) void patch({ extras: sheet.value.extras.map((x) => (x.id === row.id ? { ...x, value: v } : x)) })
  else void patch({ values: { [row.id]: v } })
}
function removeExtra(id: string) {
  void patch({ extras: sheet.value.extras.filter((x) => x.id !== id) })
}

const addingTo = ref<string | null>(null)
const newExtra = ref('')
const addInput = ref<HTMLInputElement[] | HTMLInputElement | null>(null)
function openAdd(groupId: string) {
  addingTo.value = groupId
  newExtra.value = ''
  void nextTick(() => (Array.isArray(addInput.value) ? addInput.value[0] : addInput.value)?.focus())
}
async function addExtra(groupId: string) {
  const name = newExtra.value.trim()
  if (!name) return
  await patch({ extras: [...sheet.value.extras, { id: newId('x'), name, value: 0, groupId }] })
  newExtra.value = ''
  addingTo.value = null
}

// ── Abilities ───────────────────────────────────────────────────────────────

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

// ── Chat rolls (the GM's are secret, like the other sheets) ─────────────────

async function sendRoll(formulaWithLabel: string) {
  if (!props.campaignId) return
  const prefix = isMJ.value ? '/sr' : '/r'
  await chatStore.sendMessage(`${prefix} ${formulaWithLabel}`, props.campaignId, props.authorId)
}
</script>

<style scoped>
.gsheet {
  color: var(--sh-ink); font-family: var(--sh-font); padding: 4px;
  /* Flat buttons, the ability form's button and focus take the sheet's accent (the game's old identity is indigo). */
  --color-primary: var(--sh-accent);
  --color-primary-soft: transparent;
  --q-primary: var(--sh-accent);
  --g-gold-line: color-mix(in srgb, var(--sh-accent) 40%, transparent);
}
.g-empty { margin: 12px 2px; font-size: 0.8125rem; color: var(--sh-ink-muted); }
.g-editable { cursor: pointer; border-bottom: 1px dotted var(--sh-ink-faint); }
.g-editable:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }

/* ── Head: gauges + defense shield ── */
.g-head { display: flex; align-items: stretch; gap: 12px; }
.g-res { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.g-res-row { display: flex; align-items: center; gap: 4px; }
.g-res-label {
  width: 72px; flex-shrink: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--res);
}
.g-track {
  position: relative; flex: 1; height: 10px; border-radius: 5px; overflow: hidden;
  background: color-mix(in srgb, var(--res) 14%, var(--sh-line));
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
}
.gsheet--compact .g-track { height: 6px; }
.g-fill {
  position: absolute; inset: 0; transform-origin: left center; border-radius: 5px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--res) 80%, white), var(--res) 55%, color-mix(in srgb, var(--res) 75%, black));
  transition: transform 300ms var(--sg-ease, ease);
}
.g-nums { min-width: 52px; text-align: right; white-space: nowrap; font-size: 0.8125rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.g-sep { color: var(--sh-ink-faint); margin: 0 1px; }
.g-max { color: var(--sh-ink-muted); font-weight: 400; font-size: 0.75rem; }
.g-pop-formula { margin-bottom: 6px; font-size: 0.75rem; color: var(--sh-ink-muted, #aeb9d3); }
.g-adj { color: var(--sh-ink-faint) !important; }
.g-adj:hover { color: var(--sh-accent) !important; }

.g-defense {
  flex-shrink: 0; width: 64px; padding: 8px 4px 14px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--sh-accent) 22%, var(--sh-surface)), var(--sh-surface));
  /* Shield: flat top, point at the bottom. */
  clip-path: polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%);
}
.g-defense-val { font-family: var(--sh-title-font); font-size: 1.5rem; line-height: 1; color: var(--sh-accent); }
.g-defense-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.5625rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--sh-ink-muted); }
.gsheet--compact .g-defense { display: none; }

/* ── Groups ── */
.g-group { margin-top: 16px; }
.g-title {
  display: flex; align-items: center; gap: 8px; margin: 0 2px 10px;
  font-family: var(--sh-title-font); font-size: 1.05rem; font-weight: 400; line-height: 1.2; color: var(--sh-ink);
}
.g-title::after { content: ''; order: 1; flex: 1; height: 1px; background: linear-gradient(90deg, var(--g-gold-line), transparent); }
.g-title-hint { order: 2; font-family: var(--sh-font); font-size: 0.6875rem; color: var(--sh-ink-faint); letter-spacing: 0.04em; }
.g-title-btn { order: 3; color: var(--sh-accent) !important; }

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
.g-medal-adj, .g-row-adj { display: flex; justify-content: center; opacity: 0; transition: opacity 0.15s; }
.g-medal:hover .g-medal-adj, .g-medal:focus-within .g-medal-adj,
.g-row:hover .g-row-adj, .g-row:focus-within .g-row-adj { opacity: 1; }
.g-medal-adj :deep(.q-btn), .g-row-adj :deep(.q-btn) { color: var(--sh-ink-muted) !important; }
.g-own-mark { margin-left: 3px; vertical-align: 1px; color: var(--sh-accent); }

/* Other groups: lists, two columns when there is room */
.g-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr; gap: 2px 14px; }
@container sheet (min-width: 420px) { .g-list { grid-template-columns: 1fr 1fr; } }
.g-row { display: flex; align-items: center; min-width: 0; border-bottom: 1px solid var(--sh-line); }
.g-row-roll {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 6px 4px;
  border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: 4px;
}
.g-row-roll:disabled { cursor: default; }
.g-row-roll:focus-visible { outline: 2px solid var(--sh-accent); }
.g-row-die { color: var(--sh-ink-faint); transition: color 0.15s, transform 0.2s var(--sg-ease, ease); }
.g-row-roll:not(:disabled):hover .g-row-die { color: var(--sh-accent); transform: rotate(-20deg); }
.g-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; }
.g-row-sub { font-size: 0.6875rem; color: var(--sh-ink-faint); font-variant-numeric: tabular-nums; }
.g-pill {
  min-width: 38px; padding: 2px 8px; border-radius: 999px; text-align: center;
  border: 1px solid var(--g-gold-line); background: color-mix(in srgb, var(--sh-accent) 8%, transparent);
  font-weight: 600; font-size: 0.8125rem; font-variant-numeric: tabular-nums; color: var(--sh-accent);
}
.g-row-adj { flex-shrink: 0; }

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

/* Abilities */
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
@media (hover: none) { .g-medal-adj, .g-row-adj, .g-ability-acts { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .g-fill, .g-medal-ring, .g-row-die, .g-chevron { transition: none; }
}
</style>
