<script setup lang="ts">
// Spells tab of the 5E sheet (under the casting numbers and slots): spells known and prepared by level,
// those always prepared (with what gives them), official texts FR / EN, the spell manager (strict limits of the
// class table, spellbook, spells chosen for features and feats), casting (slot, Pact Magic, Ritual, without a slot:
// slot spent, attack or save DC, damage / healing to the chat) and Concentration (Constitution save after damage).
import { computed, reactive, ref } from 'vue'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { useSystemI18n } from '../core/useSystemI18n'
import type { ClassKey } from './data'
import { SPELL_KEYS, spellOf, type SpellMeta } from './spells'
import {
  CHANGE_ON_LONG_REST, MENTAL, abilityPicks, chosenAbility, canKnowCantrip, canPrepare, canWriteInBook, cantripLimit,
  initiateFeats, preparedLimit, spellPicks, spellbookFree, type SheetSpell,
} from './spellcasting'
import { choiceOf } from './rules'
import { useSpellActions } from './sheet/useSpellActions'
import { textBlocks, useSrdTexts } from './texts'
import type { Srd5eSheet } from './types'

type Fields = Partial<Record<keyof Srd5eSheet, unknown>>
const props = defineProps<{
  sheet: Srd5eSheet
  canEdit: boolean
  canRoll: boolean
  patch: (fields: Fields) => Promise<void>
}>()

const { st } = useSystemI18n('srd5e')
const { nameOf } = useSrdTexts()
const {
  spells: all, spellsReady, spellName, spellText, classAbility, summary, waysOf, firstWay, wayLabel, wayPreview, replacedBy,
  castSpell, rollAgain, canRollAgain, rollConcentration,
} = useSpellActions()
const s = computed(() => props.sheet)
const open = reactive<Record<string, boolean>>({})

// ── What is listed ─────────────────────────────────────────────────────

const byLevel = computed(() => {
  const groups: { level: number; spells: SheetSpell[] }[] = []
  for (const sp of all.value) {
    let g = groups.find((x) => x.level === sp.m.l)
    if (!g) groups.push((g = { level: sp.m.l, spells: [] }))
    g.spells.push(sp)
  }
  for (const g of groups) g.spells.sort((a, b) => spellName(a.key).localeCompare(spellName(b.key)))
  return groups
})
const srcLabel = (src: string) => (src.startsWith('opt.') ? st(src) : nameOf(src))
const tagTitle = (m: SpellMeta) => [m.k ? st('sp.concentration') : '', m.r ? st('sp.ritual') : ''].filter(Boolean).join(', ')

// ── Counters ───────────────────────────────────────────────────────────

const limits = computed(() => ({
  cantrips: cantripLimit(s.value),
  prepared: preparedLimit(s.value),
  book: spellbookFree(s.value),
}))
const changeHint = computed(() => (CHANGE_ON_LONG_REST.includes(s.value.classKey) ? st('sp.changeRest') : st('sp.changeLevel')))

// ── Manager ────────────────────────────────────────────────────────────

type Tab = 'cantrips' | 'prepared' | 'book' | 'other'
const manageOpen = ref(false)
const tab = ref<Tab>('prepared')
const search = ref('')
const levelFilter = ref<number | null>(null)
const picks = computed(() => spellPicks(s.value))
const ablePicks = computed(() => abilityPicks(s.value))
const initiates = computed(() => initiateFeats(s.value))
const tabs = computed(() => {
  const t: { key: Tab; label: string }[] = []
  if (classAbility.value && limits.value.cantrips > 0) t.push({ key: 'cantrips', label: st('sp.tabCantrips') })
  if (s.value.classKey === 'wizard') t.push({ key: 'book', label: st('sp.tabBook') })
  if (classAbility.value && limits.value.prepared > 0) t.push({ key: 'prepared', label: st('sp.tabPrepared') })
  if (picks.value.length || ablePicks.value.length || initiates.value.some((f) => f.id !== 'bg')) t.push({ key: 'other', label: st('sp.tabOther') })
  return t
})
function openManager() {
  if (!tabs.value.some((t) => t.key === tab.value)) tab.value = tabs.value[0]?.key ?? 'prepared'
  manageOpen.value = true
}
const norm = (x: string) => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
function filtered(allowed: (k: string) => boolean): string[] {
  const q = norm(search.value.trim())
  return SPELL_KEYS.filter((k) => allowed(k)
    && (levelFilter.value == null || spellOf(k)!.l === levelFilter.value)
    && (!q || norm(spellName(k)).includes(q)))
    .sort((a, b) => spellOf(a)!.l - spellOf(b)!.l || spellName(a).localeCompare(spellName(b)))
}
const tabList = computed(() => {
  if (tab.value === 'cantrips') return filtered((k) => canKnowCantrip(s.value, k))
  if (tab.value === 'book') return filtered((k) => canWriteInBook(s.value, k))
  if (tab.value === 'prepared') return filtered((k) => canPrepare(s.value, k))
  return []
})
const tabSelected = computed<string[]>(() => (tab.value === 'cantrips' ? s.value.cantrips : tab.value === 'book' ? s.value.spellbook : s.value.prepared))
const tabMax = computed(() => (tab.value === 'cantrips' ? limits.value.cantrips : tab.value === 'book' ? Infinity : limits.value.prepared))
const levelChips = computed(() => {
  const levels = new Set<number>()
  if (tab.value === 'cantrips') return []
  SPELL_KEYS.forEach((k) => { if (tab.value === 'book' ? canWriteInBook(s.value, k) : canPrepare(s.value, k)) levels.add(spellOf(k)!.l) })
  return [...levels].sort((a, b) => a - b)
})

async function toggle(key: string) {
  const sel = tabSelected.value
  const has = sel.includes(key)
  if (!has && sel.length >= tabMax.value) return
  const next = has ? sel.filter((k) => k !== key) : [...sel, key]
  if (tab.value === 'cantrips') await props.patch({ cantrips: next })
  else if (tab.value === 'book') await props.patch({ spellbook: next, ...(has ? { prepared: s.value.prepared.filter((k) => k !== key) } : {}) })
  else await props.patch({ prepared: next })
}
async function togglePick(choiceKey: string, key: string, max: number) {
  const sel = choiceOf(s.value, choiceKey)
  const has = sel.includes(key)
  if (!has && sel.length >= max) return
  await props.patch({ choices: { ...s.value.choices, [choiceKey]: has ? sel.filter((k) => k !== key) : [...sel, key] } })
}
const setChoice = (choiceKey: string, value: string) => props.patch({ choices: { ...s.value.choices, [choiceKey]: [value] } })
const pickSearch = reactive<Record<string, string>>({})
function pickList(allowed: (m: SpellMeta) => boolean, choiceKey: string): string[] {
  const q = norm((pickSearch[choiceKey] ?? '').trim())
  return SPELL_KEYS.filter((k) => allowed(spellOf(k)!) && (!q || norm(spellName(k)).includes(q)))
    .sort((a, b) => spellOf(a)!.l - spellOf(b)!.l || spellName(a).localeCompare(spellName(b)))
}

// ── Casting ────────────────────────────────────────────────────────────

const castOpen = ref(false)
const casting = ref<SheetSpell | null>(null)
const ways = computed(() => (casting.value ? waysOf(casting.value) : []))
const wayIndex = ref(0)
const critical = ref(false)
const busy = ref(false)
function openCast(sp: SheetSpell) {
  casting.value = sp
  critical.value = false
  wayIndex.value = firstWay(waysOf(sp))
  castOpen.value = true
}
const castPreview = computed(() => {
  const w = ways.value[wayIndex.value]
  return casting.value && w ? wayPreview(casting.value, w) : ''
})
const replaces = computed(() => (casting.value ? replacedBy(casting.value) : ''))

async function cast() {
  const sp = casting.value
  const way = ways.value[wayIndex.value]
  if (!sp || !way || busy.value) return
  busy.value = true
  try {
    await castSpell(sp, way, critical.value, () => { castOpen.value = false })
  } finally { busy.value = false }
}

// ── Concentration ──────────────────────────────────────────────────────

const conc = computed(() => s.value.concentration)
const endConcentration = () => props.patch({ concentration: null, concentrationDc: 0 })
const blocksOf = (key: string) => textBlocks(spellText(key)?.t ?? [])
const pieces = (p: string) => p.split(/(\*\*.+?\*\*)/).filter(Boolean).map((t) => (t.startsWith('**') ? { b: true, t: t.slice(2, -2) } : { b: false, t }))
const lists: ClassKey[] = ['cleric', 'druid', 'wizard']
</script>

<template>
  <div class="ss">
    <!-- Concentration -->
    <div v-if="conc" class="ss-conc" :class="{ check: s.concentrationDc > 0 }" role="status">
      <div class="ss-conc-head">
        <q-icon name="mdi-head-snowflake-outline" />
        <span><b>{{ st('sp.concOn', { name: spellName(conc.key) }) }}</b> <small>{{ st('sp.levelShort', { n: conc.level }) }}</small></span>
        <button v-if="canRoll && canRollAgain(conc.key)" type="button" class="ss-btn" data-shortcut="concentration.again" @click="rollAgain(conc.key, conc.level)">
          <q-icon name="mdi-dice-multiple" />{{ st('sp.rollAgain') }}
        </button>
        <button v-if="canEdit" type="button" class="ss-btn" @click="endConcentration">{{ st('sp.concEnd') }}</button>
      </div>
      <div v-if="s.concentrationDc > 0" class="ss-conc-check">
        <span>{{ st('sp.concCheck', { dc: s.concentrationDc }) }}</span>
        <button type="button" class="ss-btn on" :disabled="!canRoll" data-shortcut="concentration.save" @click="rollConcentration">{{ st('sp.concRoll', { dc: s.concentrationDc }) }}</button>
      </div>
    </div>

    <!-- Counters -->
    <div class="ss-counts">
      <span v-if="classAbility && limits.cantrips" class="ss-count" :class="{ full: s.cantrips.length >= limits.cantrips }">{{ st('sp.countCantrips', { n: s.cantrips.length, max: limits.cantrips }) }}</span>
      <span v-if="s.classKey === 'wizard'" class="ss-count">{{ st('sp.countBook', { n: s.spellbook.length }) }}</span>
      <span v-if="classAbility && limits.prepared" class="ss-count" :class="{ full: s.prepared.length >= limits.prepared }">{{ st('sp.countPrepared', { n: s.prepared.length, max: limits.prepared }) }}</span>
      <q-btn v-if="canEdit && tabs.length" unelevated dense no-caps class="ss-manage" icon="mdi-book-open-variant" :label="st('sp.manage')" @click="openManager" />
    </div>

    <p v-if="!spellsReady" class="ss-faint">{{ st('sp.loading') }}</p>
    <p v-else-if="!all.length" class="ss-faint">{{ canEdit && tabs.length ? st('sp.noneEdit') : st('sp.none') }}</p>

    <!-- Lists by level -->
    <template v-for="g in byLevel" :key="g.level">
      <div class="ss-rule"><span>{{ g.level === 0 ? st('sp.cantrips') : st('sp.levelN', { n: g.level }) }}</span></div>
      <div v-for="sp in g.spells" :key="sp.key" class="ss-spell" :data-spell="sp.key" :data-shortcut="`spell.${sp.key}`">
        <div class="ss-head">
          <button type="button" class="ss-name" :aria-expanded="!!open[sp.key]" @click="open[sp.key] = !open[sp.key]">
            <q-icon :name="open[sp.key] ? 'expand_less' : 'expand_more'" size="16px" />{{ spellName(sp.key) }}
          </button>
          <span v-if="sp.m.k || sp.m.r" class="ss-tags" :title="tagTitle(sp.m)">
            <b v-if="sp.m.k">C</b><b v-if="sp.m.r">R</b>
          </span>
          <button v-if="canEdit" type="button" class="ss-cast" :class="{ off: !waysOf(sp).length }"
            :aria-label="st('sp.castName', { name: spellName(sp.key) })" @click="openCast(sp)">
            <q-icon name="mdi-auto-fix" /><span>{{ st('sp.cast') }}</span>
          </button>
        </div>
        <p class="ss-line">
          {{ st(`sp.time.${sp.m.t}`) }} · {{ spellText(sp.key)?.r }}<template v-if="summary(sp)"> · <b>{{ summary(sp) }}</b></template>
        </p>
        <p v-if="sp.granted.length && !sp.prepared" class="ss-src">{{ st('sp.always', { src: [...new Set(sp.granted.map((g) => srcLabel(g.src)))].join(', ') }) }}</p>
        <div v-if="open[sp.key] && spellText(sp.key)" class="ss-text">
          <p class="ss-school">{{ st(sp.m.l === 0 ? 'sp.schoolCantrip' : 'sp.schoolLevel', { school: st(`sp.school.${sp.m.s}`), n: sp.m.l }) }}</p>
          <dl class="ss-meta">
            <dt>{{ st('sp.castTime') }}</dt><dd>{{ spellText(sp.key)!.ct }}</dd>
            <dt>{{ st('sp.range') }}</dt><dd>{{ spellText(sp.key)!.r }}</dd>
            <dt>{{ st('sp.components') }}</dt><dd>{{ spellText(sp.key)!.cp }}</dd>
            <dt>{{ st('sp.duration') }}</dt><dd>{{ spellText(sp.key)!.d }}</dd>
          </dl>
          <template v-for="(b, i) in blocksOf(sp.key)" :key="i">
            <p v-if="b.kind === 'p'"><template v-for="(pc, j) in pieces(b.text)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
            <table v-else class="ss-table">
              <tr v-for="(r, ri) in b.rows" :key="ri" :class="{ head: r.head }">
                <component :is="r.head ? 'th' : 'td'" v-for="(c, ci) in r.cells" :key="ci">{{ c }}</component>
              </tr>
            </table>
          </template>
        </div>
      </div>
    </template>

    <!-- Manager -->
    <q-dialog v-model="manageOpen">
      <div class="seuil-dialog seuil-dialog--wide ss-dialog" role="dialog" aria-labelledby="ss-manage-title">
        <SeuilDialogHead :title="st('sp.manageTitle')" icon="mdi-book-open-variant" title-id="ss-manage-title" @close="manageOpen = false" />
        <div class="seuil-dialog-body">
          <q-tabs v-model="tab" dense no-caps align="left" class="ss-tabs">
            <q-tab v-for="t in tabs" :key="t.key" :name="t.key" :label="t.label" />
          </q-tabs>
          <template v-if="tab !== 'other'">
            <p class="ss-hint">
              <template v-if="tab === 'cantrips'">{{ st('sp.countCantrips', { n: s.cantrips.length, max: limits.cantrips }) }}</template>
              <template v-else-if="tab === 'book'">{{ st('sp.bookHint', { n: Math.max(0, limits.book - s.spellbook.length) }) }}</template>
              <template v-else>{{ st('sp.countPrepared', { n: s.prepared.length, max: limits.prepared }) }} — {{ changeHint }}<template v-if="s.classKey === 'wizard'"> {{ st('sp.fromBook') }}</template></template>
            </p>
            <div class="ss-filter">
              <q-input v-model="search" dense outlined dark clearable :label="st('sp.search')" class="ss-search">
                <template #prepend><q-icon name="search" /></template>
              </q-input>
              <div v-if="levelChips.length > 1" class="ss-levels" role="group" :aria-label="st('sp.levelFilter')">
                <button type="button" :class="{ on: levelFilter == null }" @click="levelFilter = null">{{ st('sp.allLevels') }}</button>
                <button v-for="l in levelChips" :key="l" type="button" :class="{ on: levelFilter === l }" @click="levelFilter = l">{{ l }}</button>
              </div>
            </div>
            <p v-if="!tabList.length" class="ss-faint">{{ tab === 'prepared' && s.classKey === 'wizard' ? st('sp.emptyBook') : st('sp.noMatch') }}</p>
            <div class="ss-catalog">
              <label v-for="k in tabList" :key="k" class="ss-option" :class="{ on: tabSelected.includes(k), off: !tabSelected.includes(k) && tabSelected.length >= tabMax }">
                <input type="checkbox" :checked="tabSelected.includes(k)" :disabled="!tabSelected.includes(k) && tabSelected.length >= tabMax" @change="toggle(k)">
                <span class="ss-opt-name">{{ spellName(k) }}</span>
                <small>{{ spellOf(k)!.l === 0 ? st('sp.cantripShort') : st('sp.levelShort', { n: spellOf(k)!.l }) }} · {{ st(`sp.school.${spellOf(k)!.s}`) }}<template v-if="spellOf(k)!.k"> · C</template><template v-if="spellOf(k)!.r"> · R</template></small>
              </label>
            </div>
          </template>
          <template v-else>
            <div v-for="f in initiates.filter((x) => x.id !== 'bg')" :key="`list-${f.id}`" class="ss-pick">
              <div class="ss-pick-title">{{ st('sp.listFor', { name: nameOf('feat.magicInitiate') }) }}</div>
              <q-btn-toggle :model-value="f.list" no-caps dense unelevated toggle-color="primary" :options="lists.map((l) => ({ value: l, label: st(`classes.${l}`) }))"
                @update:model-value="setChoice(`mi.${f.id}.list`, $event)" />
            </div>
            <div v-for="p in ablePicks" :key="p.key" class="ss-pick">
              <div class="ss-pick-title">{{ st('sp.abilityFor', { name: nameOf(p.title) }) }}</div>
              <q-btn-toggle :model-value="chosenAbility(s, p.key)" no-caps dense unelevated toggle-color="primary" :options="MENTAL.map((a) => ({ value: a, label: st(`abilities.${a}`) }))"
                @update:model-value="setChoice(p.key, $event)" />
            </div>
            <div v-for="p in picks" :key="p.key" class="ss-pick">
              <div class="ss-pick-title">{{ srcLabel(p.title) }} <small>{{ st('sp.pickCount', { n: choiceOf(s, p.key).length, max: p.count }) }}</small></div>
              <q-input v-model="pickSearch[p.key]" dense outlined dark clearable :label="st('sp.search')" class="ss-search" />
              <div class="ss-catalog small">
                <label v-for="k in pickList(p.allowed, p.key)" :key="k" class="ss-option" :class="{ on: choiceOf(s, p.key).includes(k), off: !choiceOf(s, p.key).includes(k) && choiceOf(s, p.key).length >= p.count }">
                  <input type="checkbox" :checked="choiceOf(s, p.key).includes(k)" :disabled="!choiceOf(s, p.key).includes(k) && choiceOf(s, p.key).length >= p.count" @change="togglePick(p.key, k, p.count)">
                  <span class="ss-opt-name">{{ spellName(k) }}</span>
                  <small>{{ spellOf(k)!.l === 0 ? st('sp.cantripShort') : st('sp.levelShort', { n: spellOf(k)!.l }) }}</small>
                </label>
              </div>
            </div>
          </template>
        </div>
      </div>
    </q-dialog>

    <!-- Cast -->
    <q-dialog v-model="castOpen">
      <div v-if="casting" class="seuil-dialog seuil-dialog--narrow ss-dialog" role="dialog" aria-labelledby="ss-cast-title">
        <SeuilDialogHead :title="st('sp.castTitle', { name: spellName(casting.key) })" icon="mdi-auto-fix" title-id="ss-cast-title" @close="castOpen = false" />
        <div class="seuil-dialog-body">
          <p v-if="!ways.length" class="ss-warn">{{ st('sp.noWay') }}</p>
          <div v-else class="ss-ways" role="radiogroup" :aria-label="st('sp.howToCast')">
            <label v-for="(w, i) in ways" :key="i" class="ss-way" :class="{ on: wayIndex === i }">
              <input v-model="wayIndex" type="radio" name="ss-way" :value="i">{{ wayLabel(w) }}
            </label>
          </div>
          <p v-if="castPreview" class="ss-preview">{{ castPreview }}</p>
          <q-checkbox v-if="casting.m.sm" v-model="critical" dense :label="st('sp.smiteCrit')" />
          <p v-if="replaces" class="ss-warn">{{ st('sp.replaces', { name: replaces }) }}</p>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="st('cancel')" @click="castOpen = false" />
          <q-btn unelevated no-caps class="seuil-dialog-ok" :label="st('sp.cast')" :disable="!ways.length || busy" :loading="busy" @click="cast" />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<style scoped>
.ss-faint { color: var(--ink-3); font-size: 0.78rem; }
.ss-counts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 4px 0 6px; }
.ss-count { font-size: 0.72rem; padding: 2px 9px; border-radius: 999px; border: 1px solid var(--line); background: var(--seal); color: var(--ink-2); }
.ss-count.full { color: var(--ink); border-color: var(--gold); }
.ss-manage { margin-left: auto; background: var(--seal); color: var(--ink); border: 1px solid var(--gold); font-size: 0.76rem; }
.ss-rule { display: flex; align-items: center; gap: 10px; margin: 12px 0 6px; color: var(--ink-2); }
.ss-rule::before, .ss-rule::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, var(--gold) 30%, var(--gold) 70%, transparent); opacity: 0.7; }
.ss-rule span { font-family: 'New Rocker', Georgia, serif; font-size: 0.95rem; }
.ss-spell { padding: 7px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); margin-bottom: 6px; }
.ss-head { display: flex; align-items: center; gap: 8px; }
.ss-name { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 2px; border: 0; background: none; padding: 0; font: 400 1rem 'New Rocker', Georgia, serif; text-align: left; cursor: pointer; color: var(--ink); }
.ss-tags { display: inline-flex; gap: 3px; }
.ss-tags b { font: 700 0.6rem Inter, sans-serif; width: 16px; height: 16px; display: inline-grid; place-items: center; border-radius: 4px; border: 1px solid var(--gold); color: var(--ink-2); }
.ss-cast { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--gold); background: var(--seal); color: var(--ink); border-radius: 8px; padding: 3px 9px; font-size: 0.74rem; cursor: pointer; }
.ss-cast.off { opacity: 0.55; }
.ss-cast:hover { background: var(--gold); color: var(--paper); }
.ss-line { margin: 3px 0 0; font-size: 0.72rem; color: var(--ink-2); }
.ss-line b { color: var(--ink); font-weight: 600; }
.ss-src { margin: 3px 0 0; font-size: 0.7rem; color: var(--crimson); font-weight: 600; }
.ss-text { margin-top: 6px; font-size: 0.78rem; color: var(--ink-2); line-height: 1.45; }
.ss-text p { margin: 0 0 5px; }
.ss-text strong { color: var(--ink); }
.ss-school { font-style: italic; }
.ss-meta { display: grid; grid-template-columns: max-content 1fr; gap: 1px 10px; margin: 0 0 6px; }
.ss-meta dt { font-weight: 600; color: var(--ink); }
.ss-meta dd { margin: 0; }
.ss-table { border-collapse: collapse; margin: 4px 0 8px; font-size: 0.74rem; width: 100%; }
.ss-table td, .ss-table th { border: 1px solid var(--line); padding: 3px 6px; text-align: left; vertical-align: top; }
.ss-table th { background: var(--seal); color: var(--ink); }
.ss-conc { border: 1px solid var(--gold); background: var(--seal); border-radius: 10px; padding: 7px 10px; margin-bottom: 8px; font-size: 0.78rem; color: var(--ink); }
.ss-conc.check { border-color: var(--crimson); box-shadow: 0 0 0 1px var(--crimson) inset; }
.ss-conc-head, .ss-conc-check { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ss-conc-head > span { flex: 1; min-width: 0; }
.ss-conc-check { margin-top: 6px; color: var(--crimson); font-weight: 600; }
.ss-btn { border: 1px solid var(--line); background: var(--paper-2); border-radius: 8px; padding: 3px 9px; font-size: 0.74rem; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; color: var(--ink); }
.ss-btn.on { background: var(--crimson); color: var(--crimson-ink); border-color: transparent; }
.ss-btn:disabled { opacity: 0.5; cursor: default; }
/* Dialogs (rendered in <body>: the dialog's own tokens) */
.ss-tabs { margin-bottom: 8px; }
.ss-hint { font-size: 0.8rem; opacity: 0.85; margin: 0 0 8px; }
.ss-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
.ss-search { flex: 1; min-width: 180px; }
.ss-levels { display: flex; flex-wrap: wrap; gap: 4px; }
.ss-levels button { min-width: 30px; padding: 3px 8px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.2); background: transparent; color: inherit; cursor: pointer; font-size: 0.78rem; }
.ss-levels button.on { border-color: var(--q-primary); color: var(--q-primary); }
.ss-catalog { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 4px; max-height: 52vh; overflow-y: auto; }
.ss-catalog.small { max-height: 30vh; }
.ss-option { display: grid; grid-template-columns: auto 1fr; column-gap: 8px; align-items: center; padding: 5px 8px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.1); cursor: pointer; }
.ss-option small { grid-column: 2; opacity: 0.7; font-size: 0.7rem; }
.ss-option.on { border-color: var(--q-primary); }
.ss-option.off { opacity: 0.45; cursor: default; }
.ss-opt-name { font-size: 0.86rem; }
.ss-pick { margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; }
.ss-pick-title { font-weight: 600; }
.ss-pick-title small { font-weight: 400; opacity: 0.7; margin-left: 6px; }
.ss-ways { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
.ss-way { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.12); cursor: pointer; }
.ss-way.on { border-color: var(--q-primary); }
.ss-preview { font-size: 0.82rem; opacity: 0.85; }
.ss-warn { color: #e8a87c; font-size: 0.82rem; }
</style>
