<template>
  <div class="sheet-root q-pa-xs">
    <!-- ── Ressources compact (panel mode) ── -->
    <template v-if="compact">
      <div class="res-compact q-mb-sm">
        <div class="res-compact-item">
          <q-icon name="favorite" color="negative" size="12px" />
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
          <span class="res-compact-val">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </div>
        <div v-if="isMage" class="res-compact-item">
          <q-icon name="auto_awesome" size="12px" style="color:#8b5cf6" />
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn mana-adj" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <span class="res-compact-val mana-compact-val">{{ sheet.manaCurrent }}/{{ sheet.manaMax }}</span>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn mana-adj" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </div>
      </div>
    </template>

    <!-- ── Ressources full (dialog mode) ── -->
    <template v-else>
      <div class="section-label">Ressources</div>
      <div class="q-mb-sm">
        <div class="resource-row q-mb-xs">
          <div class="resource-label"><q-icon name="favorite" color="negative" size="13px" /><span>PV</span></div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn hp-adj" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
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
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn hp-adj" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </div>
        <div v-if="isMage" class="resource-row">
          <div class="resource-label mana-label"><q-icon name="auto_awesome" size="13px" /><span>Mana</span></div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" class="res-adj-btn mana-adj" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <div class="resource-track"><div class="resource-fill mana-fill" :style="{ width: `${manaPercent}%` }" /></div>
          <div class="resource-nums mana-nums">
            <span class="res-current">{{ sheet.manaCurrent }}</span><span class="res-sep">/</span>
            <span class="res-max" :class="{ 'cursor-pointer': canEdit }">{{ sheet.manaMax }}
              <q-popup-edit v-if="canEdit" :model-value="sheet.manaMax" @save="(v: unknown) => patchField('manaMax', Number(v))" v-slot="scope">
                <q-input v-model.number="scope.value" type="number" min="0" max="999" dense autofocus outlined color="deep-purple-4" label="Mana max" @keyup.enter="scope.set">
                  <template #append><q-btn flat round dense icon="check" size="xs" color="deep-purple-4" @click="scope.set" /></template>
                </q-input>
              </q-popup-edit>
            </span>
          </div>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" class="res-adj-btn mana-adj" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </div>
      </div>
    </template>
    <!-- ── Stats ── -->
    <div class="section-label">Statistiques</div>
    <div class="row q-col-gutter-xs q-mb-sm">
      <div v-for="stat in STATS" :key="stat.key" class="col-6">
        <q-card flat class="stat-card" :class="{ 'cursor-pointer': !!campaignId }" @click="campaignId ? rollStat(stat.key) : undefined">
          <div class="stat-label">{{ stat.label }}</div>
          <div class="stat-value" :class="statValueClass(sheet[stat.key])">{{ formatStat(sheet[stat.key]) }}</div>
          <q-icon v-if="campaignId" name="mdi-dice-d20" size="xs" class="dice-hint" />
          <q-tooltip v-if="campaignId">Lancer {{ rollCheck(sheet, stat.key) }}</q-tooltip>
          <div v-if="canEdit" class="stat-edit-trigger" @click.stop>
            <q-icon name="edit" size="xs" />
            <q-popup-edit :model-value="sheet[stat.key]" @save="(val: unknown) => patchField(stat.key, Number(val))" v-slot="scope">
              <div style="min-width: 130px">
                <div class="text-caption text-grey-4 q-mb-sm">{{ stat.label }}</div>
                <q-input v-model.number="scope.value" type="number" min="-5" max="5" dense autofocus outlined color="accent" label="Valeur (-5 à +5)" @keyup.enter="scope.set">
                  <template #append><q-btn flat round dense icon="check" size="xs" color="accent" @click="scope.set" /></template>
                </q-input>
              </div>
            </q-popup-edit>
          </div>
        </q-card>
      </div>
    </div>

    <!-- ── Équipement ── -->
    <div class="section-label">Équipement</div>
    <div class="equip-row q-mb-sm">
      <div class="defense-badge">
        <q-icon name="shield" size="12px" /><span class="defense-val">{{ sheet.defense }}</span><span class="defense-sub">Déf</span>
      </div>
      <div class="col q-pl-xs">
        <q-select v-if="canEdit" :model-value="sheet.weapon" :options="weaponOptions" label="Arme" dense outlined color="accent" emit-value map-options clearable @update:model-value="patchField('weapon', $event)" />
        <div v-else class="equip-chip">
          <q-icon name="mdi-sword" size="12px" color="grey-6" />
          <span class="equip-chip-name">{{ sheet.weapon ? WEAPONS[sheet.weapon].label : '—' }}</span>
          <span v-if="sheet.weapon" class="equip-chip-dice">{{ WEAPONS[sheet.weapon].dice }}</span>
        </div>
      </div>
      <div class="col q-pl-xs">
        <q-select v-if="canEdit" :model-value="sheet.armor" :options="armorOptions" label="Armure" dense outlined color="accent" emit-value map-options clearable @update:model-value="patchField('armor', $event)" />
        <div v-else class="equip-chip">
          <q-icon name="mdi-shield-half-full" size="12px" color="grey-6" />
          <span class="equip-chip-name">{{ sheet.armor ? ARMORS[sheet.armor].label : '—' }}</span>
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
      <div class="section-label">Techniques · {{ sheet.techniques.length }}/2</div>
      <div class="q-mb-sm">
        <div v-for="slot in [0, 1]" :key="slot" class="q-mb-xs">
          <!-- Filled slot -->
          <template v-if="sheet.techniques[slot]">
            <div class="ability-slot filled-tech">
              <div class="slot-header">
                <q-icon :name="TECHNIQUES[sheet.techniques[slot]!].icon" size="13px" class="icon-tech" />
                <span class="slot-name">{{ TECHNIQUES[sheet.techniques[slot]!].label }}</span>
                <q-btn v-if="canEdit" flat round dense size="xs" icon="cached" class="reset-btn" @click="resetTechSlot(slot)" />
              </div>
              <div class="slot-desc">{{ TECHNIQUES[sheet.techniques[slot]!].description }}</div>
              <q-btn v-if="campaignId" unelevated dense no-caps size="xs" class="use-btn full-width q-mt-xs" label="Utiliser" :loading="usingTechnique === sheet.techniques[slot]" @click="useTechnique(sheet.techniques[slot]!)" />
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
        <div class="col-6"><q-btn unelevated dense no-caps size="sm" color="red-9" class="full-width" icon="close_fullscreen" label="Mêlée" :loading="resolving" @click="resolveAttack('melee')" /></div>
        <div class="col-6"><q-btn unelevated dense no-caps size="sm" color="red-7" class="full-width" icon="arrow_outward" label="Distance" :loading="resolving" @click="resolveAttack('range')" /></div>
        <div class="col-6"><q-btn unelevated dense no-caps size="sm" color="deep-orange-9" class="full-width" icon="mode_fan" :label="sheet.weapon ? `Dégâts (${WEAPONS[sheet.weapon].dice})` : 'Dégâts'" @click="sendRoll(rollDamageMelee(sheet), 'Dégâts mêlée')" /></div>
        <div v-if="sheet.weapon === 'arc'" class="col-6"><q-btn unelevated dense no-caps size="sm" color="deep-orange-7" class="full-width" icon="mode_fan" label="Dégâts distance" @click="sendRoll(rollDamageRange(sheet), 'Dégâts distance')" /></div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { api } from 'src/boot/axios'
import { ChatStore } from 'src/stores/chat'
import { CombatStore } from 'src/stores/combat'
import type { CombatTarget } from 'src/game-systems/combatTypes'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import {
  parseSheet, WEAPONS, ARMORS, TALENTS, SPELLS, TECHNIQUES, STAT_LABELS,
  type SimpleJdrSheet, type StatKey, type SpellKey, type TechniqueKey, type SpellTier,
} from './types'
import { rollCheck, rollAttackMelee, rollAttackRange, rollDamageMelee, rollDamageRange } from './diceFormulas'

const props = defineProps<{
  characterId: string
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
const sheet = ref<SimpleJdrSheet>(parseSheet(props.sheetData))
const resolving = ref(false)
const casting = ref<SpellKey | null>(null)
const usingTechnique = ref<TechniqueKey | null>(null)
const pickerTier = ref<SpellTier | null>(null)
const pickerTechSlot = ref<number | null>(null)

watch(() => props.sheetData, (val) => { sheet.value = parseSheet(val) })

// ── Computed ─────────────────────────────────────────────────────────
const isMage = computed(() => sheet.value.talent === 'mage_ne')

const sheetSummary = computed<SheetSummary>(() => {
  const resources: SheetSummary['resources'] = [
    { key: 'hp', current: sheet.value.pvCurrent, max: sheet.value.pvMax, color: 'hp' },
  ]
  if (isMage.value && sheet.value.manaMax > 0) {
    resources.push({ key: 'mana', current: sheet.value.manaCurrent, max: sheet.value.manaMax, color: 'mana' })
  }
  return { resources }
})
watch(sheetSummary, (s) => emit('summary', s), { immediate: true })
const hpPercent = computed(() => sheet.value.pvMax > 0 ? Math.min(100, (sheet.value.pvCurrent / sheet.value.pvMax) * 100) : 0)
const manaPercent = computed(() => sheet.value.manaMax > 0 ? Math.min(100, (sheet.value.manaCurrent / sheet.value.manaMax) * 100) : 0)

// ── Static data ───────────────────────────────────────────────────────
const STATS: { key: StatKey; label: string }[] = [
  { key: 'force', label: 'Force' }, { key: 'agilite', label: 'Agilité' },
  { key: 'esprit', label: 'Esprit' }, { key: 'social', label: 'Social' },
]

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

const weaponOptions = Object.entries(WEAPONS).map(([k, v]) => ({ label: `${v.label} (${v.dice})`, value: k }))
const armorOptions = Object.entries(ARMORS).map(([k, v]) => ({ label: `${v.label} (+${v.defBonus} Déf)`, value: k }))

// ── Helpers ───────────────────────────────────────────────────────────
function spellsByTier(tier: SpellTier) { return SPELL_LIST.filter(s => s.tier === tier) }
function chosenSpellForTier(tier: SpellTier): SpellKey | undefined { return sheet.value.spells.find(k => SPELLS[k]?.tier === tier) }
function availableForTechSlot(slot: number) {
  const others = sheet.value.techniques.filter((_, i) => i !== slot)
  return TECHNIQUE_LIST.filter(t => !others.includes(t.key))
}
function statValueClass(n: number) { return n > 0 ? 'stat-positive' : n < 0 ? 'stat-negative' : 'stat-neutral' }
function formatStat(n: number) { return n >= 0 ? `+${n}` : `${n}` }

// ── Talent (class) ────────────────────────────────────────────────────
async function setTalent(key: keyof typeof TALENTS) {
  if (!props.canEdit || sheet.value.talent === key) return
  const data: Record<string, unknown> = { talent: key }
  if (key === 'mage_ne' && sheet.value.manaMax === 0) {
    data.manaMax = 6
    data.manaCurrent = 6
  }
  pickerTier.value = null
  pickerTechSlot.value = null
  await patch(data)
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
  await patch({ techniques: sheet.value.techniques.filter((_, i) => i !== slot) })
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
    switch (key) {
      case 'projectile_magique': await applyDmgSpell(`1d6${e !== 0 ? sign : ''}`, '⚡ Projectile magique'); break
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
    await api.put(`/character/${t.characterId}/sheet`, { pvCurrent: newHp })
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
    await api.put(`/character/${t.characterId}/sheet`, { pvCurrent: newHp })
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
  usingTechnique.value = key
  try {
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
  await chatStore.sendMessage(`/r ${formula} [${label}]`, props.campaignId, props.authorId)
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
async function resolveAttack(type: 'melee' | 'range') {
  if (!props.campaignId) return
  const t = props.target
  if (!t) {
    await sendRoll(type === 'melee' ? rollAttackMelee(sheet.value) : rollAttackRange(sheet.value), type === 'melee' ? 'Attaque mêlée' : 'Attaque distance')
    return
  }
  resolving.value = true
  try {
    const atkStat = type === 'melee' ? sheet.value.force : sheet.value.agilite
    const talentBonus = type === 'range' && sheet.value.talent === 'tireur' ? 2 : 0
    const die = d20(), total = die + atkStat + talentBonus
    const isNat20 = die === 20, isNat1 = die === 1
    const defense = t.defense ?? 10
    const hit = isNat20 || (!isNat1 && total >= defense)
    const bonusStr = (atkStat + talentBonus) >= 0 ? `+${atkStat + talentBonus}` : `${atkStat + talentBonus}`
    let msg = `**${type === 'melee' ? 'Attaque mêlée' : 'Attaque distance'}** vs *${t.name}* (Déf. ${defense}) — ${die}${bonusStr} = **${total}**`
    if (isNat20) msg += ' ⚡ **CRITIQUE !**'
    else if (isNat1) msg += ' 💀 Échec critique'
    else if (hit) msg += ' ✅ Touché'
    else msg += ' ❌ Raté'
    if (hit && t.characterId) {
      const { total: rawDmg, detail: dmgDetail } = evalFormula(type === 'melee' ? rollDamageMelee(sheet.value) : rollDamageRange(sheet.value))
      let dmg = isNat20 ? rawDmg * 2 : rawDmg
      if (sheet.value.talent === 'berserker' && sheet.value.pvCurrent < 5) dmg += 2
      msg += ` — Dégâts : ${dmgDetail}${isNat20 ? ' ×2' : ''} = **${dmg}**`
      const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
      msg += ` (${t.name} : ${newHp}/${t.maxHp ?? '?'} PV)`
      await api.put(`/character/${t.characterId}/sheet`, { pvCurrent: newHp })
      if (combatStore.session && props.campaignId) {
        await combatStore.updateParticipant(props.campaignId, combatStore.session.id, t.participantId, { currentHp: newHp })
      }
      if (newHp === 0) msg += ' 💀 **Inconscient !**'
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
    const res = await api.put<{ sheetData: string }>(`/character/${props.characterId}/sheet`, data)
    if (res.data.sheetData) { sheet.value = parseSheet(res.data.sheetData); emit('updated', res.data.sheetData) }
  } catch (e) { console.error('Erreur mise à jour fiche', e) }
}
</script>

<style scoped>
.sheet-root { color: #e0d8f0; }

.section-label {
  font-size: 0.58rem; font-weight: 700; letter-spacing: 0.1em;
  text-transform: uppercase; color: rgba(255,255,255,0.28);
  margin-bottom: 6px; padding: 0 2px; display: block;
}

/* ── Stats ── */
.stat-card {
  background: rgba(255,255,255,0.04); border: 1px solid rgba(139,92,246,0.15);
  border-radius: 8px; position: relative; padding: 8px 6px 6px; text-align: center;
  transition: border-color 0.15s, background 0.15s;
}
.stat-card:hover { border-color: rgba(139,92,246,0.4); background: rgba(139,92,246,0.07); }
.stat-label { font-size: 0.58rem; text-transform: uppercase; letter-spacing: 0.07em; color: rgba(255,255,255,0.32); margin-bottom: 2px; }
.stat-value { font-size: 1.55rem; font-weight: 800; line-height: 1; margin-bottom: 2px; letter-spacing: -0.02em; }
.stat-positive { color: #86efac; text-shadow: 0 0 12px rgba(134,239,172,0.4); }
.stat-neutral   { color: rgba(255,255,255,0.55); }
.stat-negative  { color: #fca5a5; text-shadow: 0 0 12px rgba(252,165,165,0.4); }
.stat-edit-trigger { position: absolute; top: 3px; right: 3px; opacity: 0; cursor: pointer; padding: 2px; border-radius: 4px; color: rgba(255,255,255,0.4); transition: opacity 0.15s; }
.stat-card:hover .stat-edit-trigger { opacity: 1; }
.dice-hint { position: absolute; bottom: 4px; right: 6px; opacity: 0; transition: opacity 0.15s; color: rgba(255,255,255,0.35); }
.stat-card:hover .dice-hint { opacity: 1; }

/* ── Resources compact ── */
.res-compact { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 4px 2px; }
.res-compact-item { display: flex; align-items: center; gap: 3px; }
.res-compact-val { font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.75); min-width: 32px; text-align: center; }
.mana-compact-val { color: #c4b5fd; }

/* ── Resources full ── */
.resource-row { display: flex; align-items: center; gap: 5px; }
.resource-label { display: flex; align-items: center; gap: 3px; min-width: 48px; font-size: 0.62rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(255,100,100,0.6); }
.mana-label { color: rgba(139,92,246,0.7); }
.resource-track { flex: 1; height: 10px; background: rgba(255,255,255,0.07); border-radius: 5px; overflow: hidden; }
.resource-fill { height: 100%; border-radius: 5px; transition: width 300ms ease; }
.hp-fill { background: linear-gradient(90deg,#b91c1c,#ef4444); box-shadow: 0 0 8px rgba(239,68,68,0.35); }
.mana-fill { background: linear-gradient(90deg,#5b21b6,#8b5cf6); box-shadow: 0 0 8px rgba(139,92,246,0.35); }
.resource-nums { font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.75); min-width: 38px; text-align: right; white-space: nowrap; }
.mana-nums { color: #c4b5fd; }
.res-sep { color: rgba(255,255,255,0.25); margin: 0 1px; }
.res-max { color: rgba(255,255,255,0.35); font-weight: 400; font-size: 0.65rem; }
.mana-nums .res-max { color: rgba(196,181,253,0.45); }
.res-adj-btn { opacity: 0.45; transition: opacity 0.15s; }
.res-adj-btn:hover { opacity: 1; }
.hp-adj   { color: #ef4444 !important; }
.mana-adj { color: #8b5cf6 !important; }

/* ── Equipment ── */
.equip-row { display: flex; align-items: center; }
.defense-badge { display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(139,92,246,0.1); border: 1px solid rgba(139,92,246,0.22); border-radius: 8px; padding: 5px 8px; min-width: 42px; color: #a78bfa; flex-shrink: 0; }
.defense-val { font-size: 1.1rem; font-weight: 800; line-height: 1; margin: 1px 0; }
.defense-sub { font-size: 0.5rem; text-transform: uppercase; letter-spacing: 0.08em; color: rgba(167,139,250,0.5); }
.equip-chip { display: flex; align-items: center; gap: 4px; padding: 5px 7px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 6px; min-height: 30px; }
.equip-chip-name { font-size: 0.68rem; color: rgba(255,255,255,0.65); flex: 1; }
.equip-chip-dice { font-size: 0.58rem; font-weight: 700; color: rgba(251,191,36,0.75); background: rgba(251,191,36,0.08); padding: 1px 4px; border-radius: 3px; }

/* ── Talent (class) ── */
.talent-option {
  padding: 8px 9px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.07);
  background: rgba(255,255,255,0.03); transition: border-color 0.12s, background 0.12s;
  position: relative;
}
.talent-option.cursor-pointer:hover {
  border-color: rgba(255,255,255,0.15); background: rgba(255,255,255,0.05);
}
.talent-selected-mage {
  background: rgba(91,33,182,0.18) !important;
  border-color: rgba(139,92,246,0.5) !important;
  box-shadow: 0 0 10px rgba(139,92,246,0.15);
}
.talent-selected-fighter {
  background: rgba(180,120,20,0.15) !important;
  border-color: rgba(201,162,39,0.45) !important;
  box-shadow: 0 0 10px rgba(201,162,39,0.1);
}
.talent-unselected { opacity: 0.45; }
.talent-opt-name { font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.85); margin-bottom: 2px; }
.talent-opt-desc { font-size: 0.6rem; color: rgba(255,255,255,0.4); margin-bottom: 4px; }
.talent-type-tag { display: inline-block; font-size: 0.52rem; font-weight: 700; padding: 1px 5px; border-radius: 10px; letter-spacing: 0.05em; }
.tag-mage    { background: rgba(139,92,246,0.2); color: #c4b5fd; border: 1px solid rgba(139,92,246,0.3); }
.tag-fighter { background: rgba(201,162,39,0.15); color: #fde68a; border: 1px solid rgba(201,162,39,0.3); }

/* ── Ability slots (shared) ── */
.ability-slot {
  border-radius: 8px; border: 1px solid transparent;
  padding: 8px 9px;
}
.empty-slot {
  display: flex; align-items: center; gap: 6px; cursor: pointer;
  border: 1px dashed rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.02);
  transition: border-color 0.12s, background 0.12s;
}
.empty-slot:hover { border-color: rgba(255,255,255,0.25); background: rgba(255,255,255,0.04); }

.filled-tech {
  background: rgba(180,130,20,0.1);
  border-color: rgba(201,162,39,0.3);
}
.filled-spell { background: rgba(60,20,120,0.15); }
.tier-1 { border-color: rgba(139,92,246,0.2); }
.tier-2 { border-color: rgba(139,92,246,0.38); }
.tier-3 { border-color: rgba(139,92,246,0.58); box-shadow: 0 0 10px rgba(139,92,246,0.1); }

.slot-header { display: flex; align-items: center; gap: 5px; margin-bottom: 3px; }
.slot-name { font-size: 0.65rem; font-weight: 700; color: rgba(255,255,255,0.85); flex: 1; }
.slot-desc { font-size: 0.58rem; color: rgba(255,255,255,0.35); }
.reset-btn { color: rgba(255,255,255,0.3) !important; margin-left: auto; flex-shrink: 0; }
.reset-btn:hover { color: rgba(255,255,255,0.7) !important; }

.icon-tech  { color: #fbbf24; flex-shrink: 0; }
.icon-spell { color: #a78bfa; flex-shrink: 0; }

.mana-cost-row { display: flex; gap: 2px; align-items: center; flex-shrink: 0; }
.mana-orb { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: #8b5cf6; box-shadow: 0 0 4px rgba(139,92,246,0.7); flex-shrink: 0; }

/* Picker */
.picker-panel {
  border-radius: 8px; border: 1px solid rgba(255,255,255,0.08);
  background: rgba(15,10,25,0.95);
  overflow: hidden;
}
.picker-option {
  display: flex; align-items: center; gap: 7px;
  padding: 7px 10px; cursor: pointer;
  border-bottom: 1px solid rgba(255,255,255,0.04);
  transition: background 0.1s;
}
.picker-option:last-child { border-bottom: none; }
.picker-option:hover { background: rgba(255,255,255,0.06); }
.picker-name { font-size: 0.65rem; font-weight: 700; color: rgba(255,255,255,0.8); flex: 1; }
.picker-desc { font-size: 0.58rem; color: rgba(255,255,255,0.32); text-align: right; }

/* Action buttons */
.use-btn {
  background: rgba(180,130,20,0.35) !important; color: #fde68a !important;
  font-size: 0.6rem !important; border: 1px solid rgba(201,162,39,0.3) !important;
  transition: background 0.15s !important;
}
.use-btn:hover { background: rgba(180,130,20,0.55) !important; }
.cast-btn {
  background: rgba(91,33,182,0.45) !important; color: #ddd6fe !important;
  font-size: 0.6rem !important; letter-spacing: 0.03em;
  border: 1px solid rgba(139,92,246,0.3) !important; transition: background 0.15s !important;
}
.cast-btn:hover:not(:disabled) { background: rgba(109,40,217,0.65) !important; }
.cast-btn:disabled { opacity: 0.35 !important; }

/* ── Combat ── */
.target-info { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.15); }
.target-def-chip { font-size: 0.62rem; font-weight: 700; padding: 1px 5px; border-radius: 8px; background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.3); color: #fca5a5; }
</style>
