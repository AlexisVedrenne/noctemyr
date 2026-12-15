<template>
  <div class="sheet-root q-pa-xs">
    <!-- ── Ressources compact (panel mode) ── -->
    <template v-if="compact">
      <div class="res-compact q-mb-sm">
        <div class="res-compact-item">
          <q-icon name="favorite" color="negative" size="12px" />
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resLess', { res: 'PV' })" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
          <span class="res-compact-val">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resMore', { res: 'PV' })" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </div>
        <div v-if="sheet.talent" class="res-compact-item">
          <q-icon :name="resourceStyle.icon" size="12px" :style="{ color: resourceStyle.main }" />
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resLess', { res: 'Mana' })" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <span class="res-compact-val" :style="{ color: resourceStyle.text }">{{ sheet.manaCurrent }}/{{ sheet.manaMax }}</span>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resMore', { res: 'Mana' })" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </div>
      </div>
    </template>

    <!-- ── Ressources full (dialog mode) ── -->
    <template v-else>
      <div class="section-label">Ressources</div>
      <div class="q-mb-sm">
        <div class="resource-row q-mb-xs">
          <div class="resource-label"><q-icon name="favorite" color="negative" size="13px" /><span>PV</span></div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resLess', { res: 'PV' })" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
          <div class="resource-track"><div class="resource-fill hp-fill" :style="{ width: `${hpPercent}%` }" /></div>
          <div class="resource-nums">
            <span class="res-current">{{ sheet.pvCurrent }}</span><span class="res-sep">/</span>
            <span class="res-max" :class="{ 'cursor-pointer': canEdit }">{{ sheet.pvMax }}
              <q-popup-edit v-if="canEdit" :model-value="sheet.pvMax" @save="(v: unknown) => patchField('pvMax', Number(v))" v-slot="scope">
                <q-input v-model.number="scope.value" type="number" min="1" max="999" dense autofocus outlined color="negative" label="PV max" @keyup.enter="scope.set">
                  <template #append><q-btn flat round dense icon="check" size="xs" color="negative" @click="scope.set" /></template>
                </q-input>
              </q-popup-edit>
            </span>
          </div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" :aria-label="tr('game.characterSheet.resMore', { res: 'PV' })" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </div>
        <div v-if="sheet.talent" class="resource-row">
          <div class="resource-label" :style="{ color: resourceStyle.main + 'b3' }">
            <q-icon :name="resourceStyle.icon" size="13px" :style="{ color: resourceStyle.main }" />
            <span>{{ resourceStyle.label }}</span>
          </div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resLess', { res: 'Mana' })" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <div class="resource-track">
            <div class="resource-fill" :style="{ width: `${manaPercent}%`, background: `linear-gradient(90deg,${resourceStyle.dark},${resourceStyle.main})`, boxShadow: `0 0 8px ${resourceStyle.main}59` }" />
          </div>
          <div class="resource-nums" :style="{ color: resourceStyle.text }">
            <span class="res-current">{{ sheet.manaCurrent }}</span><span class="res-sep">/</span>
            <span class="res-max">{{ sheet.manaMax }}</span>
          </div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn" :style="{ color: resourceStyle.main }" :aria-label="tr('game.characterSheet.resMore', { res: 'Mana' })" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </div>
      </div>
    </template>
    <!-- ── Stats ── -->
    <div class="section-label">Statistiques</div>
    <div v-if="canEdit" class="points-row q-mb-xs">
      <span class="points-label">Points de création</span>
      <div class="points-track">
        <div class="points-fill" :style="{ width: `${Math.min(100, (statPointsUsed / statPool) * 100)}%`, opacity: statPointsRemaining === 0 ? 1 : 0.7 }" />
      </div>
      <span class="points-counter" :class="{ 'points-done': statPointsRemaining === 0 }">
        {{ statPointsRemaining }}/{{ statPool }}
        <q-popup-edit :model-value="statPool" @save="(v: unknown) => patchField('statPool', Math.max(statPointsUsed, Number(v)))" v-slot="scope">
          <q-input v-model.number="scope.value" type="number" min="1" max="12" dense autofocus outlined dark color="primary" label="Pool de stats (MJ)" @keyup.enter="scope.set">
            <template #append><q-btn flat round dense icon="check" size="xs" color="primary" @click="scope.set" /></template>
          </q-input>
        </q-popup-edit>
      </span>
    </div>
    <div class="row q-col-gutter-xs q-mb-sm">
      <div v-for="stat in STATS" :key="stat.key" class="col-6">
        <div class="stat-card" :class="{ 'cursor-pointer': !!campaignId }" @click="campaignId ? rollStat(stat.key) : undefined">
          <div class="stat-label">{{ stat.label }}</div>
          <div class="stat-value" :class="statValueClass(sheet[stat.key])">{{ formatStat(sheet[stat.key]) }}</div>
          <q-icon v-if="campaignId" name="mdi-dice-d20" size="xs" class="dice-hint" />
          <q-tooltip v-if="campaignId">Lancer {{ rollCheck(sheet, stat.key) }}</q-tooltip>
          <div v-if="canEdit" class="stat-adj-row" @click.stop>
            <q-btn flat round dense size="xs" icon="remove" class="stat-adj-btn"
              :disable="sheet[stat.key] <= 0"
              :aria-label="tr('game.characterSheet.resLess', { res: stat.label })"
              @click="adjustStat(stat.key, -1)" />
            <q-btn flat round dense size="xs" icon="add" class="stat-adj-btn"
              :disable="sheet[stat.key] >= STAT_MAX_PER || statPointsRemaining <= 0"
              :aria-label="tr('game.characterSheet.resMore', { res: stat.label })"
              @click="adjustStat(stat.key, +1)" />
          </div>
        </div>
      </div>
    </div>

    <!-- ── Équipement ── -->
    <div class="section-label">Équipement</div>
    <div class="equip-grid q-mb-sm">
      <div class="defense-badge">
        <q-icon name="shield" size="12px" /><span class="defense-val">{{ sheet.defense }}</span><span class="defense-sub">Déf</span>
      </div>
      <div class="equip-right">
        <div>
          <q-select v-if="canEdit" :model-value="sheet.weapon" :options="weaponOptions" label="Arme" dense outlined dark color="primary" emit-value map-options clearable class="sheet-input" @update:model-value="patchField('weapon', $event)" />
          <div v-else class="equip-chip">
            <q-icon name="mdi-sword" size="12px" color="grey-6" />
            <span class="equip-chip-name">{{ sheet.weapon ? WEAPONS[sheet.weapon].label : '—' }}</span>
            <span v-if="sheet.weapon" class="equip-chip-dice">{{ WEAPONS[sheet.weapon].dice }}</span>
          </div>
        </div>
        <div>
          <q-select v-if="canEdit" :model-value="sheet.armor" :options="armorOptions" label="Armure" dense outlined dark color="primary" emit-value map-options clearable class="sheet-input" @update:model-value="patchField('armor', $event)" />
          <div v-else class="equip-chip">
            <q-icon name="mdi-shield-half-full" size="12px" color="grey-6" />
            <span class="equip-chip-name">{{ sheet.armor ? ARMORS[sheet.armor].label : '—' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Classe (Talent) ── -->
    <div class="section-label">Classe</div>
    <div class="row q-col-gutter-xs q-mb-sm">
      <div v-for="t in TALENT_LIST" :key="t.key" class="col-6">
        <div
          class="talent-option"
          :class="{
            'talent-selected-mage': sheet.talent === t.key && t.key === 'mage_ne',
            'talent-selected-fighter': sheet.talent === t.key && t.key !== 'mage_ne',
            'talent-unselected': sheet.talent !== t.key,
            'cursor-pointer': canEdit && sheet.talent !== t.key,
          }"
          @click="setTalent(t.key)"
        >
          <div class="talent-opt-name">{{ t.label }}</div>
          <div class="talent-opt-desc">{{ t.description }}</div>
          <div class="talent-type-tag" :class="t.key === 'mage_ne' ? 'tag-mage' : 'tag-fighter'">
            {{ t.key === 'mage_ne' ? '✦ Mage' : '⚔ Combat' }}
          </div>
        </div>
      </div>
    </div>

    <!-- ── Techniques (non-mage) ── -->
    <template v-if="!isMage">
      <div class="section-label">Techniques · {{ sheet.techniques.filter(Boolean).length }}/3</div>
      <div class="q-mb-sm">
        <div v-for="slot in [0, 1, 2]" :key="slot" class="q-mb-xs">
          <!-- Filled slot -->
          <template v-if="sheet.techniques[slot]">
            <div class="ability-slot filled-tech">
              <div class="slot-header">
                <q-icon :name="TECHNIQUES[sheet.techniques[slot]!].icon" size="13px" class="icon-tech" />
                <span class="slot-name">{{ TECHNIQUES[sheet.techniques[slot]!].label }}</span>
                <span class="tech-cost-row">
                  <span v-for="i in TECHNIQUES[sheet.techniques[slot]!].cost" :key="i" class="tech-cost-pip" />
                </span>
                <q-btn v-if="canEdit" flat round dense size="xs" icon="cached" class="reset-btn" @click="resetTechSlot(slot)" />
              </div>
              <div class="slot-desc">{{ TECHNIQUES[sheet.techniques[slot]!].description }}</div>
              <q-btn
                v-if="campaignId"
                unelevated dense no-caps size="xs"
                class="use-btn full-width q-mt-xs"
                :label="`Utiliser · ${TECHNIQUES[sheet.techniques[slot]!].cost}⚡`"
                :disable="sheet.manaCurrent < TECHNIQUES[sheet.techniques[slot]!].cost || usingTechnique === sheet.techniques[slot]"
                :loading="usingTechnique === sheet.techniques[slot]"
                @click="useTechnique(sheet.techniques[slot]!)"
              />
            </div>
          </template>

          <!-- Empty slot -->
          <template v-else>
            <div v-if="canEdit" class="ability-slot empty-slot" @click="toggleTechPicker(slot)">
              <q-icon name="add_circle_outline" size="14px" class="text-grey-7" />
              <span class="text-caption text-grey-7">Choisir une technique</span>
              <q-icon :name="pickerTechSlot === slot ? 'expand_less' : 'expand_more'" size="14px" class="text-grey-8 q-ml-auto" />
            </div>
          </template>

          <!-- Picker -->
          <div v-if="canEdit && pickerTechSlot === slot" class="picker-panel q-mt-xs">
            <div v-for="tech in availableForTechSlot(slot)" :key="tech.key" class="picker-option" @click="pickTechnique(slot, tech.key)">
              <q-icon :name="tech.icon" size="12px" class="icon-tech" />
              <span class="picker-name">{{ tech.label }}</span>
              <span class="picker-desc">{{ tech.description }}</span>
              <span class="picker-cost">{{ tech.cost }}⚡</span>
            </div>
            <div v-if="availableForTechSlot(slot).length === 0" class="text-caption text-grey-7 q-pa-xs">Toutes les techniques sont prises</div>
          </div>
        </div>
      </div>
    </template>

    <!-- ── Magie (mage) ── -->
    <template v-if="isMage">
      <div class="section-label">Magie</div>
      <div class="q-mb-sm">
        <div v-for="tier in TIERS" :key="tier" class="q-mb-xs">
          <!-- Filled slot -->
          <template v-if="chosenSpellForTier(tier)">
            <div class="ability-slot" :class="`filled-spell tier-${tier}`">
              <div class="slot-header">
                <q-icon :name="SPELL_ICONS[chosenSpellForTier(tier)!]" size="13px" class="icon-spell" />
                <span class="slot-name">{{ SPELLS[chosenSpellForTier(tier)!].label }}</span>
                <span class="mana-cost-row">
                  <span v-for="i in SPELLS[chosenSpellForTier(tier)!].cost" :key="i" class="mana-orb" />
                </span>
                <q-btn v-if="canEdit" flat round dense size="xs" icon="cached" class="reset-btn" @click="resetSpellTier(tier)" />
              </div>
              <div class="slot-desc">{{ SPELLS[chosenSpellForTier(tier)!].effect }}</div>
              <q-btn
                v-if="campaignId"
                unelevated dense no-caps size="xs"
                class="cast-btn full-width q-mt-xs"
                :label="`Lancer · ${SPELLS[chosenSpellForTier(tier)!].cost}✦`"
                :disable="sheet.manaCurrent < SPELLS[chosenSpellForTier(tier)!].cost || casting === chosenSpellForTier(tier)"
                :loading="casting === chosenSpellForTier(tier)"
                @click="castSpell(chosenSpellForTier(tier)!)"
              />
            </div>
          </template>

          <!-- Empty slot -->
          <template v-else>
            <div v-if="canEdit" class="ability-slot empty-slot" @click="toggleSpellPicker(tier)">
              <q-icon name="auto_awesome" size="13px" class="text-grey-7" />
              <span class="text-caption text-grey-7">{{ TIER_LABELS[tier] }}</span>
              <q-icon :name="pickerTier === tier ? 'expand_less' : 'expand_more'" size="14px" class="text-grey-8 q-ml-auto" />
            </div>
          </template>

          <!-- Picker -->
          <div v-if="canEdit && pickerTier === tier" class="picker-panel q-mt-xs">
            <div v-for="spell in spellsByTier(tier)" :key="spell.key" class="picker-option" @click="selectSpell(spell.key)">
              <q-icon :name="SPELL_ICONS[spell.key]" size="12px" class="icon-spell" />
              <span class="picker-name">{{ spell.label }}</span>
              <span class="picker-desc">{{ spell.effect }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ── Combat / Actions ── -->
    <div v-if="campaignId">
      <div class="section-label">{{ inCombat ? 'Combat' : 'Actions' }}</div>
      <div v-if="inCombat && target" class="target-info q-mb-xs">
        <q-icon name="mdi-target" color="negative" size="13px" />
        <span class="text-caption text-grey-3">vs {{ target.name }}</span>
        <span class="target-def-chip">Déf. {{ target.defense ?? '?' }}</span>
        <span v-if="target.currentHp !== undefined" class="text-caption text-grey-5">{{ target.currentHp }}/{{ target.maxHp ?? '?' }} PV</span>
      </div>
      <div class="row q-col-gutter-xs">
        <div v-for="cfg in attackConfigs" :key="cfg.label" :class="`col-${cfg.col}`">
          <q-btn unelevated dense no-caps size="sm" :class="`full-width atk-btn ${cfg.cssClass}`"
            :icon="cfg.icon" :label="cfg.label" :loading="resolving" @click="resolveAttack(cfg)" />
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { saveSheet, targetSheetRef } from 'src/game-systems/core/sheetAccess'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import { ChatStore } from 'src/stores/chat'
import { CombatStore } from 'src/stores/combat'
import { TokenStore } from 'src/stores/token'
import { MapStore } from 'src/stores/map'
import { CampaignStore } from 'src/stores/campaign'
import type { CombatTarget } from 'src/game-systems/combatTypes'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import { vfxBus } from 'src/game-systems/vfxBus'
import { attackVFX, deathVFX, spellVFX, techniqueVFX } from './vfx'
import {
  parseSheet, WEAPONS, ARMORS, TALENTS, SPELLS, TECHNIQUES, STAT_LABELS,
  type SimpleJdrSheet, type StatKey, type SpellKey, type TechniqueKey, type SpellTier,
} from './types'
import { rollCheck } from './diceFormulas'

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

const chatStore = ChatStore()
const combatStore = CombatStore()
const tokenStore = TokenStore()
const mapStore = MapStore()
const campaignStore = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')
const sheet = ref<SimpleJdrSheet>(parseSheet(props.sheetData))

function charPos(characterId?: string): { x: number; y: number } | null {
  if (!characterId) return null
  const gs = mapStore.gridSize
  for (const tokens of Object.values(tokenStore.tokensByStage)) {
    const t = tokens?.find(tk => tk.character?.id === characterId)
    if (t) return {
      x: t.positionX + (t.character?.tokenWidthCells ?? 1) * gs / 2,
      y: t.positionY + (t.character?.tokenHeightCells ?? 1) * gs / 2,
    }
  }
  return null
}
const resolving = ref(false)
const casting = ref<SpellKey | null>(null)
const usingTechnique = ref<TechniqueKey | null>(null)
const pickerTier = ref<SpellTier | null>(null)
const pickerTechSlot = ref<number | null>(null)

watch(() => props.sheetData, (val) => { sheet.value = parseSheet(val) })

// ── Computed ─────────────────────────────────────────────────────────
const isMage = computed(() => sheet.value.talent === 'mage_ne')

interface AttackConfig { label: string; atkStat: StatKey; dmgStat: StatKey; icon: string; cssClass: string; col: number }

const attackConfigs = computed((): AttackConfig[] => {
  const talent = sheet.value.talent
  const hasArc = sheet.value.weapon === 'arc'
  if (talent === 'tireur') {
    return hasArc
      ? [{ label: 'Tir visé',   atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range',     col: 12 }]
      : [
          { label: 'Tir visé', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range',     col: 8 },
          { label: 'Mêlée',    atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-sword',     cssClass: 'atk-melee-sec', col: 4 },
        ]
  }
  if (hasArc) {
    return [{ label: 'Tir', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range', col: 12 }]
  }
  switch (talent) {
    case 'berserker': return [{ label: 'Attaque féroce', atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-axe',                cssClass: 'atk-berserker',  col: 12 }]
    case 'agile':     return [{ label: 'Attaque rapide', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-run-fast',            cssClass: 'atk-agile',      col: 12 }]
    case 'mage_ne':   return [{ label: 'Frappe',         atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-hand-pointing-right', cssClass: 'atk-mage-melee', col: 12 }]
    default: return [
      { label: 'Mêlée',    atkStat: 'force',   dmgStat: 'force',   icon: 'close_fullscreen', cssClass: 'atk-melee',  col: 6 },
      { label: 'Distance', atkStat: 'agilite', dmgStat: 'agilite', icon: 'arrow_outward',     cssClass: 'atk-range', col: 6 },
    ]
  }
})

const resourceStyle = computed(() => {
  switch (sheet.value.talent) {
    case 'mage_ne':   return { icon: 'auto_awesome',  label: 'Mana',  dark: '#5b21b6', main: '#8b5cf6', text: '#c4b5fd' }
    case 'berserker': return { icon: 'mdi-fire',       label: 'Furie', dark: '#b91c1c', main: '#ef4444', text: '#fca5a5' }
    case 'tireur':    return { icon: 'mdi-crosshairs', label: 'Focus', dark: '#b45309', main: '#f59e0b', text: '#fde68a' }
    case 'agile':     return { icon: 'mdi-run-fast',   label: 'Élan',  dark: '#0e7490', main: '#06b6d4', text: '#a5f3fc' }
    default:          return { icon: 'bolt',            label: 'Énergie', dark: '#4b5563', main: '#6b7280', text: '#d1d5db' }
  }
})

const sheetSummary = computed<SheetSummary>(() => {
  const resources: SheetSummary['resources'] = [
    { key: 'hp', current: sheet.value.pvCurrent, max: sheet.value.pvMax, color: 'hp' },
  ]
  if (sheet.value.talent && sheet.value.manaMax > 0) {
    resources.push({ key: 'resource', current: sheet.value.manaCurrent, max: sheet.value.manaMax, color: isMage.value ? 'mana' : 'vigueur' })
  }
  return { resources }
})
watch(sheetSummary, (s) => emit('summary', s), { immediate: true })
const hpPercent = computed(() => sheet.value.pvMax > 0 ? Math.min(100, (sheet.value.pvCurrent / sheet.value.pvMax) * 100) : 0)
const manaPercent = computed(() => sheet.value.manaMax > 0 ? Math.min(100, (sheet.value.manaCurrent / sheet.value.manaMax) * 100) : 0)

// ── Static data ───────────────────────────────────────────────────────
const STAT_MAX_PER = 3
const statPool = computed(() => sheet.value.statPool ?? 6)

const STATS: { key: StatKey; label: string }[] = [
  { key: 'force', label: 'Force' }, { key: 'agilite', label: 'Agilité' },
  { key: 'esprit', label: 'Esprit' }, { key: 'social', label: 'Social' },
]

const statPointsUsed = computed(() =>
  sheet.value.force + sheet.value.agilite + sheet.value.esprit + sheet.value.social
)
const statPointsRemaining = computed(() => statPool.value - statPointsUsed.value)

const TALENT_LIST = Object.entries(TALENTS).map(([key, val]) => ({ key: key as keyof typeof TALENTS, ...val }))
const TIERS = [1, 2, 3] as const
const TIER_LABELS: Record<SpellTier, string> = { 1: 'Sort mineur', 2: 'Sort moyen', 3: 'Sort majeur' }

const SPELL_ICONS: Record<SpellKey, string> = {
  projectile_magique: 'mdi-lightning-bolt', givre: 'mdi-snowflake', eclair: 'mdi-weather-lightning',
  soin: 'mdi-heart-plus', bouclier: 'mdi-shield-star', lien_mystique: 'mdi-link-variant',
  explosion: 'mdi-fire', tempete: 'mdi-weather-tornado', resurrection: 'mdi-shimmer',
}

const SPELL_LIST = Object.entries(SPELLS).map(([key, val]) => ({ key: key as SpellKey, ...val }))
const TECHNIQUE_LIST = Object.entries(TECHNIQUES).map(([key, val]) => ({ key: key as TechniqueKey, ...val }))

function meetsReqs(reqs: Partial<Record<StatKey, number>> | undefined): boolean {
  if (!reqs) return true
  return (Object.entries(reqs) as [StatKey, number][]).every(([s, n]) => sheet.value[s] >= n)
}
function reqLabel(reqs: Partial<Record<StatKey, number>> | undefined): string {
  if (!reqs) return ''
  return ' [' + (Object.entries(reqs) as [StatKey, number][]).map(([s, n]) => `${STAT_LABELS[s]} ${n}+`).join(', ') + ']'
}
const weaponOptions = computed(() =>
  Object.entries(WEAPONS).map(([k, v]) => {
    const ok = meetsReqs(v.requires)
    return { label: `${v.label} (${v.dice})${ok ? '' : reqLabel(v.requires)}`, value: k, disable: !ok }
  })
)
const armorOptions = computed(() =>
  Object.entries(ARMORS).map(([k, v]) => {
    const ok = meetsReqs(v.requires)
    return { label: `${v.label} (+${v.defBonus} Déf)${ok ? '' : reqLabel(v.requires)}`, value: k, disable: !ok }
  })
)

// ── Helpers ───────────────────────────────────────────────────────────
function spellsByTier(tier: SpellTier) { return SPELL_LIST.filter(s => s.tier === tier) }
function chosenSpellForTier(tier: SpellTier): SpellKey | undefined { return sheet.value.spells.find(k => SPELLS[k]?.tier === tier) }
function availableForTechSlot(slot: number) {
  const others = sheet.value.techniques.filter((k, i) => i !== slot && k !== null)
  return TECHNIQUE_LIST.filter(t => !others.includes(t.key))
}
function statValueClass(n: number) { return n > 0 ? 'stat-positive' : n < 0 ? 'stat-negative' : 'stat-neutral' }
function formatStat(n: number) { return n >= 0 ? `+${n}` : `${n}` }

// ── Stat adjustment (point-buy) ───────────────────────────────────────
async function adjustStat(key: StatKey, delta: number) {
  if (!props.canEdit) return
  const current = sheet.value[key]
  const next = current + delta
  if (next < 0) return
  if (next > STAT_MAX_PER) return
  if (delta > 0 && statPointsRemaining.value <= 0) return
  if (key === 'force') {
    const newPvMax = 20 + next * 2
    const newPvCurrent = Math.min(sheet.value.pvCurrent, newPvMax)
    await patch({ force: next, pvMax: newPvMax, pvCurrent: newPvCurrent })
  } else {
    await patchField(key, next)
  }
}

// ── Talent (class) ────────────────────────────────────────────────────
async function setTalent(key: keyof typeof TALENTS) {
  if (!props.canEdit || sheet.value.talent === key) return
  pickerTier.value = null
  pickerTechSlot.value = null
  await patch({ talent: key, manaCurrent: 999 })
}

// ── Spell picking ─────────────────────────────────────────────────────
function toggleSpellPicker(tier: SpellTier) { pickerTier.value = pickerTier.value === tier ? null : tier }
async function selectSpell(key: SpellKey) {
  const tier = SPELLS[key].tier
  const filtered = sheet.value.spells.filter(k => SPELLS[k]?.tier !== tier)
  await patch({ spells: [...filtered, key] })
  pickerTier.value = null
}
async function resetSpellTier(tier: SpellTier) {
  await patch({ spells: sheet.value.spells.filter(k => SPELLS[k]?.tier !== tier) })
  pickerTier.value = tier
}

// ── Technique picking ─────────────────────────────────────────────────
function toggleTechPicker(slot: number) { pickerTechSlot.value = pickerTechSlot.value === slot ? null : slot }
async function pickTechnique(slot: number, key: TechniqueKey) {
  const techniques = [...sheet.value.techniques]
  techniques[slot] = key
  await patch({ techniques })
  pickerTechSlot.value = null
}
async function resetTechSlot(slot: number) {
  const techniques = [...sheet.value.techniques]
  techniques[slot] = null
  await patch({ techniques })
  pickerTechSlot.value = slot
}

// ── Spell casting ─────────────────────────────────────────────────────
async function castSpell(key: SpellKey) {
  const spell = SPELLS[key]
  if (!spell || sheet.value.manaCurrent < spell.cost) return
  casting.value = key
  try {
    await patch({ manaCurrent: sheet.value.manaCurrent - spell.cost })
    if (!props.campaignId) return
    const e = sheet.value.esprit
    const sign = e >= 0 ? `+${e}` : `${e}`
    const srcPos = charPos(props.characterId)
    const tgtPos = charPos(props.target?.characterId)
    const fx = spellVFX(key, tgtPos?.x ?? srcPos?.x ?? 0, tgtPos?.y ?? srcPos?.y ?? 0, srcPos?.x, srcPos?.y)
    fx.forEach(f => vfxBus.emit(f))
    switch (key) {
      case 'projectile_magique': await applyDmgSpell(`1d4${e !== 0 ? sign : ''}`, '⚡ Projectile magique'); break
      case 'givre':              await applyDmgSpell('1d4', '❄️ Givre'); break
      case 'eclair':             await applyDmgSpell('1d4', '🌩️ Éclair aveuglant'); break
      case 'soin':               await applyHealSpell('1d8', '💚 Soin', false); break
      case 'bouclier':           await chatStore.sendMessage('🛡 **Bouclier** — +3 défense jusqu\'au prochain tour', props.campaignId, props.authorId); break
      case 'lien_mystique':      await chatStore.sendMessage('🔗 **Lien mystique** — cible immobilisée 1 tour', props.campaignId, props.authorId); break
      case 'explosion':          await sendRoll(`1d10${e !== 0 ? sign : ''}`, '💥 Explosion (zone)'); break
      case 'tempete':            await sendRoll('2d6', '🌪️ Tempête de feu (zone)'); break
      case 'resurrection':       await applyHealSpell('1d8', '✨ Résurrection', true); break
    }
  } finally { casting.value = null }
}

// Si cible combat → applique les dégâts. Sinon → jet simple au chat.
async function applyDmgSpell(formula: string, label: string) {
  if (!props.campaignId) return
  const t = props.inCombat && props.target?.characterId ? props.target : null
  if (t) {
    const { total: dmg, detail } = evalFormula(formula)
    const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
    await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
    if (combatStore.session) {
      await combatStore.updateParticipant(props.campaignId, combatStore.session.id, t.participantId, { currentHp: newHp })
    }
    let msg = `${label} vs *${t.name}* — ${detail} = **${dmg}** dégâts (${newHp}/${t.maxHp ?? '?'} PV)`
    if (newHp === 0) msg += ' 💀 **Inconscient !**'
    await chatStore.sendMessage(msg, props.campaignId, props.authorId)
  } else {
    await sendRoll(formula, label)
  }
}

// Soin : cible combat si présente, sinon self. targetOnly=true → nécessite cible (résurrection).
async function applyHealSpell(formula: string, label: string, targetOnly: boolean) {
  if (!props.campaignId) return
  const { total: heal, detail } = evalFormula(formula)
  const t = props.target?.characterId ? props.target : null
  if (!t && targetOnly) {
    await chatStore.sendMessage(`${label} — aucune cible sélectionnée`, props.campaignId, props.authorId)
    return
  }
  if (t) {
    const newHp = Math.min(t.maxHp ?? 999, (t.currentHp ?? 0) + heal)
    await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
    if (combatStore.session) {
      await combatStore.updateParticipant(props.campaignId, combatStore.session.id, t.participantId, { currentHp: newHp })
    }
    await chatStore.sendMessage(`${label} → *${t.name}* — ${detail} = **+${heal}** PV (${newHp}/${t.maxHp ?? '?'} PV)`, props.campaignId, props.authorId)
  } else {
    const newHp = Math.min(sheet.value.pvMax, sheet.value.pvCurrent + heal)
    await patch({ pvCurrent: newHp })
    await chatStore.sendMessage(`${label} — ${detail} = **+${heal}** PV (${newHp}/${sheet.value.pvMax} PV)`, props.campaignId, props.authorId)
  }
}

// ── Technique use ─────────────────────────────────────────────────────
async function useTechnique(key: TechniqueKey) {
  if (!props.campaignId) return
  const cost = TECHNIQUES[key].cost
  if (sheet.value.manaCurrent < cost) return
  usingTechnique.value = key
  try {
    await patch({ manaCurrent: sheet.value.manaCurrent - cost })
    const techPos = charPos(props.characterId)
    if (techPos) techniqueVFX(key, techPos.x, techPos.y).forEach(f => vfxBus.emit(f))
    switch (key) {
      case 'frappe_puissante': await sendRoll('1d4', 'Frappe puissante – dégâts bonus'); break
      case 'parade':           await chatStore.sendMessage('🛡 **Parade** — annule les dégâts de la prochaine attaque reçue', props.campaignId, props.authorId); break
      case 'cri_de_guerre':    await chatStore.sendMessage('⚔️ **Cri de guerre** — alliés proches +1 attaque ce tour', props.campaignId, props.authorId); break
      case 'tir_precis':       await chatStore.sendMessage('🎯 **Tir précis** — ignore 3 pts de défense sur cette attaque', props.campaignId, props.authorId); break
      case 'esquive':          await chatStore.sendMessage('💨 **Esquive** — +2 défense jusqu\'au prochain tour', props.campaignId, props.authorId); break
      case 'riposte':          await chatStore.sendMessage('🗡 **Riposte** prête — si l\'ennemi rate, contre-attaque (1d6)', props.campaignId, props.authorId); break
      case 'premiers_secours': {
        const { total: heal, detail } = evalFormula('1d4')
        const newHp = Math.min(sheet.value.pvMax, sheet.value.pvCurrent + heal)
        await patch({ pvCurrent: newHp })
        await chatStore.sendMessage(`🩺 **Premiers secours** — ${detail} = **+${heal}** PV (${newHp}/${sheet.value.pvMax} PV)`, props.campaignId, props.authorId)
        break
      }
      case 'intimidation':     await chatStore.sendMessage('😤 **Intimidation** — ennemi ciblé −2 attaque ce tour', props.campaignId, props.authorId); break
    }
  } finally { usingTechnique.value = null }
}

// ── Chat ──────────────────────────────────────────────────────────────
async function sendRoll(formula: string, label: string) {
  if (!props.campaignId) return
  const prefix = isMJ.value ? '/sr' : '/r'
  await chatStore.sendMessage(`${prefix} ${formula} [${label}]`, props.campaignId, props.authorId)
}
async function rollStat(stat: StatKey) { await sendRoll(rollCheck(sheet.value, stat), STAT_LABELS[stat]) }

// ── Combat resolution ─────────────────────────────────────────────────
function d20() { return Math.floor(Math.random() * 20) + 1 }
function evalFormula(formula: string): { total: number; detail: string } {
  const m = formula.match(/^(\d+)d(\d+)([+-]\d+)?$/)
  if (!m) return { total: 0, detail: '?' }
  const count = parseInt(m[1]!), sides = parseInt(m[2]!), bonus = m[3] ? parseInt(m[3]) : 0
  const rolls: number[] = []
  for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1)
  const diceSum = rolls.reduce((a, b) => a + b, 0)
  const total = Math.max(1, diceSum + bonus)
  const rollPart = count === 1 ? `${rolls[0]}` : `[${rolls.join('+')}]=${diceSum}`
  const bonusPart = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : ''
  return { total, detail: `${rollPart}${bonusPart}` }
}
async function resolveAttack(config: AttackConfig) {
  if (!props.campaignId) return
  const atkStat = sheet.value[config.atkStat]
  const talentBonus = sheet.value.talent === 'tireur' && config.atkStat === 'agilite' ? 2 : 0
  const totalBonus = atkStat + talentBonus
  const bonusStr = totalBonus > 0 ? `+${totalBonus}` : totalBonus < 0 ? `${totalBonus}` : ''
  const atkFormula = `1d20${bonusStr}`
  const dmgStatVal = sheet.value[config.dmgStat]
  const weaponD = sheet.value.weapon ? WEAPONS[sheet.value.weapon].dice : '1d4'
  const dmgSign = dmgStatVal > 0 ? `+${dmgStatVal}` : dmgStatVal < 0 ? `${dmgStatVal}` : ''
  const dmgFormula = `${weaponD}${dmgSign}`

  const rageBonus = sheet.value.talent === 'berserker' && sheet.value.pvCurrent < 10 ? 2 : 0
  const finalDmgFormula = rageBonus > 0 ? `${dmgFormula}+${rageBonus}` : dmgFormula

  const t = props.target
  if (!t) {
    await sendRoll(atkFormula, config.label)
    await sendRoll(finalDmgFormula, `${config.label} — Dégâts${rageBonus > 0 ? ' 🔥 Rage' : ''}`)
    return
  }
  resolving.value = true
  try {
    const die = d20(), total = die + totalBonus
    const isNat20 = die === 20, isNat1 = die === 1
    const defense = t.defense ?? 10
    const hit = isNat20 || (!isNat1 && total >= defense)
    let msg = `**${config.label}** vs *${t.name}* (Déf. ${defense}) — ${die}${bonusStr} = **${total}**`
    if (isNat20) msg += ' ⚡ **CRITIQUE !**'
    else if (isNat1) msg += ' 💀 Échec critique'
    else if (hit) msg += ' ✅ Touché'
    else msg += ' ❌ Raté'
    const srcPos = charPos(props.characterId)
    const tgtPos = charPos(t.characterId)
    if (tgtPos) {
      for (const fx of attackVFX(hit, isNat20, isNat1, tgtPos.x, tgtPos.y, srcPos?.x, srcPos?.y))
        vfxBus.emit(fx)
    }
    if (hit && t.characterId) {
      const { total: rawDmg, detail: dmgDetail } = evalFormula(finalDmgFormula)
      const dmg = isNat20 ? rawDmg * 2 : rawDmg
      msg += ` — Dégâts : ${dmgDetail}${isNat20 ? ' ×2' : ''}${rageBonus > 0 ? ' 🔥' : ''} = **${dmg}**`
      const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
      msg += ` (${t.name} : ${newHp}/${t.maxHp ?? '?'} PV)`
      await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
      if (combatStore.session && props.campaignId) {
        await combatStore.updateParticipant(props.campaignId, combatStore.session.id, t.participantId, { currentHp: newHp })
      }
      if (newHp === 0) {
        msg += ' 💀 **Inconscient !**'
        if (tgtPos) vfxBus.emit(deathVFX(tgtPos.x, tgtPos.y))
      }
    }
    await chatStore.sendMessage(msg, props.campaignId, props.authorId)
  } finally { resolving.value = false }
}

// ── Mutations ─────────────────────────────────────────────────────────
async function patchField(field: string, value: unknown) { await patch({ [field]: value }) }
async function adjustPv(delta: number) { await patch({ pvCurrent: sheet.value.pvCurrent + delta }) }
async function adjustMana(delta: number) { await patch({ manaCurrent: sheet.value.manaCurrent + delta }) }
async function patch(data: Record<string, unknown>) {
  try {
    const sheetData = await saveSheet({ characterId: props.characterId, tokenId: props.tokenId }, data)
    if (sheetData) { sheet.value = parseSheet(sheetData); emit('updated', sheetData) }
  } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
}
</script>

<style scoped>
.sheet-root { color: var(--sh-ink); font-family: var(--sh-font); }

.section-label {
  font-family: var(--sh-title-font); font-size: 1.05rem; font-weight: 400; line-height: 1.2;
  color: var(--sh-ink); margin: 10px 0 8px; padding: 0 2px; display: block;
}

/* ── Stats ── */
.stat-card {
  background: var(--sh-surface); border: 1px solid var(--sh-line);
  border-radius: 8px; position: relative; padding: 8px 6px 6px; text-align: center;
  transition: border-color 0.15s, background 0.15s;
}
.stat-card:hover { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); background: color-mix(in srgb, var(--sh-accent) 6%, transparent); }
.stat-label { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); margin-bottom: 2px; }
.stat-value { font-size: 1.6rem; font-weight: 600; line-height: 1.1; margin-bottom: 2px; }
.stat-positive { color: #86efac; text-shadow: 0 0 12px rgba(134,239,172,0.4); }
.stat-neutral   { color: var(--sh-ink); }
.stat-negative  { color: #fca5a5; text-shadow: 0 0 12px rgba(252,165,165,0.4); }
.dice-hint { position: absolute; bottom: 4px; right: 6px; opacity: 0; transition: opacity 0.15s; color: var(--sh-accent); }
.stat-card:hover .dice-hint { opacity: 1; }

/* ── Point-buy stat ── */
.stat-adj-row { display: flex; justify-content: center; gap: 4px; margin-top: 4px; }
.stat-adj-btn { color: var(--sh-ink-muted) !important; transition: color 0.15s !important; }
.stat-adj-btn:hover:not([disabled]) { color: var(--sh-accent) !important; }

.points-row { display: flex; align-items: center; gap: 6px; }
.points-label { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); white-space: nowrap; }
.points-track { flex: 1; height: 4px; background: var(--sh-line); border-radius: 2px; overflow: hidden; }
.points-fill { height: 100%; border-radius: 2px; background: var(--sh-accent); transition: width 200ms ease; }
.points-counter { font-size: 0.75rem; font-weight: 600; color: var(--sh-ink-muted); white-space: nowrap; min-width: 28px; text-align: right; }
.points-done { color: #86efac !important; }

/* ── Resources compact ── */
.res-compact { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 4px 2px; }
.res-compact-item { display: flex; align-items: center; gap: 3px; }
.res-compact-val { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); min-width: 32px; text-align: center; }
.mana-compact-val { color: #c4b5fd; }

/* ── Resources full ── */
.resource-row { display: flex; align-items: center; gap: 5px; }
.resource-label { display: flex; align-items: center; gap: 3px; min-width: 52px; font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(255,100,100,0.6); }
.mana-label { color: rgba(139,92,246,0.7); }
.resource-track { flex: 1; height: 10px; background: var(--sh-line); border-radius: 5px; overflow: hidden; }
.resource-fill { height: 100%; border-radius: 5px; transition: width 300ms ease; }
.hp-fill { background: linear-gradient(90deg,#b91c1c,#ef4444); box-shadow: 0 0 8px rgba(239,68,68,0.35); }
.mana-fill { background: linear-gradient(90deg,#5b21b6,#8b5cf6); box-shadow: 0 0 8px rgba(139,92,246,0.35); }
.resource-nums { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); min-width: 38px; text-align: right; white-space: nowrap; }
.mana-nums { color: #c4b5fd; }
.res-sep { color: var(--sh-ink-faint); margin: 0 1px; }
.res-max { color: var(--sh-ink-muted); font-weight: 400; font-size: 0.75rem; }
.mana-nums .res-max { color: rgba(196,181,253,0.45); }
.res-adj-btn { opacity: 0.45; transition: opacity 0.15s; }
.res-adj-btn:hover { opacity: 1; }
.hp-adj   { color: #ef4444 !important; }
.mana-adj { color: #8b5cf6 !important; }

/* ── Equipment ── */
.equip-grid { display: flex; align-items: flex-start; gap: 8px; }
.equip-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.defense-badge { display: flex; flex-direction: column; align-items: center; justify-content: center; background: color-mix(in srgb, var(--sh-accent) 8%, transparent); border: 1px solid color-mix(in srgb, var(--sh-accent) 35%, transparent); border-radius: 8px; padding: 5px 8px; min-width: 46px; color: var(--sh-accent); flex-shrink: 0; }
.defense-val { font-size: 1.15rem; font-weight: 700; line-height: 1; margin: 2px 0; }
.defense-sub { font-size: 0.625rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sh-ink-muted); }
.equip-chip { display: flex; align-items: center; gap: 6px; padding: 5px 8px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 6px; min-height: 30px; }
.equip-chip-name { font-size: 0.8125rem; color: var(--sh-ink); flex: 1; }
.equip-chip-dice { font-size: 0.6875rem; font-weight: 700; color: rgba(251,191,36,0.75); background: rgba(251,191,36,0.08); padding: 1px 4px; border-radius: 3px; }

/* ── Talent (class) ── */
.talent-option {
  padding: 8px 10px; border-radius: 8px; border: 1px solid var(--sh-line);
  background: var(--sh-surface); transition: border-color 0.12s, background 0.12s;
  position: relative;
}
.talent-option.cursor-pointer:hover {
  border-color: color-mix(in srgb, var(--sh-accent) 35%, transparent); background: var(--sh-surface-raised);
}
.talent-selected-mage {
  background: rgba(91,33,182,0.18) !important;
  border-color: rgba(139,92,246,0.5) !important;
  box-shadow: 0 0 10px rgba(139,92,246,0.15);
}
.talent-selected-fighter {
  background: rgba(245,158,11,0.12) !important;
  border-color: rgba(245,158,11,0.42) !important;
  box-shadow: 0 0 10px rgba(245,158,11,0.10);
}
.talent-unselected { opacity: 0.45; }
.talent-opt-name { font-family: var(--sh-title-font); font-size: 0.95rem; font-weight: 400; color: var(--sh-ink); margin-bottom: 2px; }
.talent-opt-desc { font-size: 0.6875rem; color: var(--sh-ink-muted); margin-bottom: 4px; }
.talent-type-tag { display: inline-block; font-size: 0.625rem; font-weight: 700; padding: 1px 5px; border-radius: 10px; letter-spacing: 0.05em; }
.tag-mage    { background: rgba(139,92,246,0.2); color: #c4b5fd; border: 1px solid rgba(139,92,246,0.3); }
.tag-fighter { background: rgba(245,158,11,0.12); color: #FBBF24; border: 1px solid rgba(245,158,11,0.28); }

/* ── Ability slots (shared) ── */
.ability-slot {
  border-radius: 8px; border: 1px solid transparent;
  padding: 8px 9px;
}
.empty-slot {
  display: flex; align-items: center; gap: 6px; cursor: pointer;
  border: 1px dashed var(--sh-line);
  background: transparent; color: var(--sh-ink-muted);
  transition: border-color 0.12s, background 0.12s;
}
.empty-slot:hover { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); background: var(--sh-surface); color: var(--sh-ink); }

.filled-tech {
  background: rgba(180,130,20,0.1);
  border-color: rgba(201,162,39,0.3);
}
.filled-spell { background: rgba(60,20,120,0.15); }
.tier-1 { border-color: rgba(139,92,246,0.2); }
.tier-2 { border-color: rgba(139,92,246,0.38); }
.tier-3 { border-color: rgba(139,92,246,0.58); box-shadow: 0 0 10px rgba(139,92,246,0.1); }

.slot-header { display: flex; align-items: center; gap: 5px; margin-bottom: 3px; }
.slot-name { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); flex: 1; }
.slot-desc { font-size: 0.6875rem; color: var(--sh-ink-muted); }
.reset-btn { color: var(--sh-ink-faint) !important; margin-left: auto; flex-shrink: 0; }
.reset-btn:hover { color: var(--sh-ink) !important; }

.icon-tech  { color: #fbbf24; flex-shrink: 0; }
.icon-spell { color: #a78bfa; flex-shrink: 0; }

.mana-cost-row { display: flex; gap: 2px; align-items: center; flex-shrink: 0; }
.mana-orb { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: #8b5cf6; box-shadow: 0 0 4px rgba(139,92,246,0.7); flex-shrink: 0; }

/* Picker */
.picker-panel {
  border-radius: 8px; border: 1px solid color-mix(in srgb, var(--sh-accent) 25%, transparent);
  background: var(--sh-surface-raised);
  overflow: hidden;
}
.picker-option {
  display: flex; align-items: center; gap: 7px;
  padding: 7px 10px; cursor: pointer;
  border-bottom: 1px solid var(--sh-line);
  transition: background 0.1s;
}
.picker-option:last-child { border-bottom: none; }
.picker-option:hover { background: color-mix(in srgb, var(--sh-accent) 8%, transparent); }
.picker-name { font-size: 0.8125rem; font-weight: 600; color: var(--sh-ink); flex: 1; }
.picker-desc { font-size: 0.6875rem; color: var(--sh-ink-muted); }
.picker-cost { font-size: 0.6875rem; font-weight: 700; color: #fbbf24; background: rgba(251,191,36,0.1); border: 1px solid rgba(251,191,36,0.2); border-radius: 4px; padding: 1px 5px; white-space: nowrap; margin-left: 4px; }

/* ── Technique cost pips ── */
.tech-cost-row { display: flex; gap: 2px; align-items: center; flex-shrink: 0; margin-left: 2px; }
.tech-cost-pip { width: 5px; height: 5px; border-radius: 50%; background: #fbbf24; box-shadow: 0 0 3px rgba(251,191,36,0.6); }

/* Action buttons */
.use-btn {
  background: rgba(180,130,20,0.35) !important; color: #fde68a !important;
  font-size: 0.75rem !important; border: 1px solid rgba(201,162,39,0.3) !important;
  transition: background 0.15s !important;
}
.use-btn:hover { background: rgba(180,130,20,0.55) !important; }
.cast-btn {
  background: rgba(91,33,182,0.45) !important; color: #ddd6fe !important;
  font-size: 0.75rem !important; letter-spacing: 0.03em;
  border: 1px solid rgba(139,92,246,0.3) !important; transition: background 0.15s !important;
}
.cast-btn:hover:not(:disabled) { background: rgba(109,40,217,0.65) !important; }
.cast-btn:disabled { opacity: 0.35 !important; }

/* ── Combat ── */
.target-info { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.15); }
.target-def-chip { font-size: 0.6875rem; font-weight: 700; padding: 1px 5px; border-radius: 8px; background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.3); color: #fca5a5; }

/* ── Attack buttons ── */
.atk-btn { font-size: 0.75rem !important; letter-spacing: 0.03em; transition: background 0.15s !important; }
.atk-berserker { background: rgba(185,28,28,0.55) !important; color: #fca5a5 !important; border: 1px solid rgba(239,68,68,0.35) !important; }
.atk-berserker:hover { background: rgba(185,28,28,0.75) !important; }
.atk-range { background: rgba(180,83,9,0.5) !important; color: #fde68a !important; border: 1px solid rgba(245,158,11,0.35) !important; }
.atk-range:hover { background: rgba(180,83,9,0.7) !important; }
.atk-melee-sec { background: rgba(75,85,99,0.4) !important; color: #d1d5db !important; border: 1px solid rgba(156,163,175,0.2) !important; }
.atk-melee-sec:hover { background: rgba(75,85,99,0.6) !important; }
.atk-agile { background: rgba(14,116,144,0.45) !important; color: #a5f3fc !important; border: 1px solid rgba(6,182,212,0.3) !important; }
.atk-agile:hover { background: rgba(14,116,144,0.65) !important; }
.atk-mage-melee { background: rgba(55,48,163,0.3) !important; color: #c4b5fd !important; border: 1px solid rgba(139,92,246,0.3) !important; }
.atk-mage-melee:hover { background: rgba(55,48,163,0.5) !important; }
.atk-melee { background: rgba(127,29,29,0.5) !important; color: #fca5a5 !important; border: 1px solid rgba(239,68,68,0.3) !important; }
.atk-melee:hover { background: rgba(127,29,29,0.7) !important; }

/* ── Fields (equipment): the sheet's surface and accent ── */
.sheet-input :deep(.q-field__control) { background: var(--sh-surface); border-radius: 4px; }
.sheet-input :deep(.q-field--outlined .q-field__control:before) { border-color: var(--sh-line); border-radius: 4px; }
.sheet-input :deep(.q-field--outlined:hover .q-field__control:before) { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); }
.sheet-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) { border-color: var(--sh-accent); border-radius: 4px; }
.sheet-input :deep(.q-field__label) { color: var(--sh-ink-muted); font-size: 12px; }
.sheet-input :deep(.q-field__native),
.sheet-input :deep(.q-field__input) { color: var(--sh-ink); font-size: 13px; font-family: var(--sh-font); }
.sheet-input :deep(.q-select__dropdown-icon) { color: var(--sh-ink-muted); }
</style>
