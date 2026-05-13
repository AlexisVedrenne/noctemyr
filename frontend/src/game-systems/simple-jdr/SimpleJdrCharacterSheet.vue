<template>
  <div class="q-pa-sm">
    <!-- Stats -->
    <div class="text-subtitle2 text-grey-4 q-mb-xs">Statistiques</div>
    <div class="row q-col-gutter-sm q-mb-md">
      <div v-for="stat in STATS" :key="stat.key" class="col-6">
        <q-card
          flat bordered class="stat-card text-center q-pa-sm"
          :class="{ 'cursor-pointer': !!campaignId }"
          @click="campaignId ? rollStat(stat.key) : undefined"
        >
          <div class="text-caption text-grey-5 q-mb-xs">{{ stat.label }}</div>
          <div class="text-h5 text-accent">{{ formatStat(sheet[stat.key]) }}</div>
          <q-icon v-if="campaignId" name="mdi-dice-d20" size="xs" class="dice-hint" />
          <q-tooltip v-if="campaignId">Lancer {{ rollCheck(sheet, stat.key) }}</q-tooltip>
          <div v-if="canEdit" class="stat-edit-trigger" @click.stop>
            <q-icon name="edit" size="xs" />
            <q-popup-edit
              :model-value="sheet[stat.key]"
              @save="(val: unknown) => patchField(stat.key, Number(val))"
              v-slot="scope"
            >
              <div style="min-width: 130px;">
                <div class="text-caption text-grey-4 q-mb-sm">{{ stat.label }}</div>
                <q-input
                  v-model.number="scope.value"
                  type="number"
                  min="-5"
                  max="5"
                  dense
                  autofocus
                  outlined
                  color="accent"
                  label="Valeur (-5 à +5)"
                  @keyup.enter="scope.set"
                >
                  <template #append>
                    <q-btn flat round dense icon="check" size="xs" color="accent" @click="scope.set" />
                  </template>
                </q-input>
              </div>
            </q-popup-edit>
          </div>
        </q-card>
      </div>
    </div>

    <!-- Ressources -->
    <div class="text-subtitle2 text-grey-4 q-mb-xs">Ressources</div>
    <div class="q-mb-md">
      <div class="row items-center q-gutter-sm q-mb-xs">
        <q-icon name="favorite" color="negative" />
        <div class="text-caption text-grey-4 col-2">PV</div>
        <q-linear-progress
          :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
          color="negative"
          track-color="grey-9"
          class="col"
          style="height: 8px; border-radius: 4px;"
        />
        <div class="text-caption text-grey-3" style="min-width: 50px; text-align: right;">
          {{ sheet.pvCurrent }} / {{ sheet.pvMax }}
        </div>
        <template v-if="canEdit">
          <q-btn flat round dense size="sm" icon="remove" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
          <q-btn flat round dense size="sm" icon="add" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </template>
      </div>
      <div v-if="sheet.magicEnabled" class="row items-center q-gutter-sm">
        <q-icon name="auto_awesome" color="primary" />
        <div class="text-caption text-grey-4 col-2">Mana</div>
        <q-linear-progress
          :value="sheet.manaMax > 0 ? sheet.manaCurrent / sheet.manaMax : 0"
          color="primary"
          track-color="grey-9"
          class="col"
          style="height: 8px; border-radius: 4px;"
        />
        <div class="text-caption text-grey-3" style="min-width: 50px; text-align: right;">
          {{ sheet.manaCurrent }} / {{ sheet.manaMax }}
        </div>
        <template v-if="canEdit">
          <q-btn flat round dense size="sm" icon="remove" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <q-btn flat round dense size="sm" icon="add" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </template>
      </div>
    </div>

    <!-- Équipement -->
    <div class="text-subtitle2 text-grey-4 q-mb-xs">Équipement</div>
    <div class="row q-col-gutter-sm q-mb-md">
      <div class="col-12">
        <div class="row items-center q-gutter-sm">
          <q-icon name="shield" color="accent" />
          <span class="text-caption text-grey-4">Défense</span>
          <q-chip dense color="accent" text-color="dark">{{ sheet.defense }}</q-chip>
        </div>
      </div>
      <div class="col-6">
        <q-select
          v-if="canEdit"
          v-model="weaponModel"
          :options="weaponOptions"
          label="Arme"
          dense outlined color="accent"
          emit-value map-options clearable
          @update:model-value="patchField('weapon', $event)"
        />
        <div v-else class="text-caption text-grey-4">
          Arme : {{ sheet.weapon ? WEAPONS[sheet.weapon].label : '—' }}
          <span v-if="sheet.weapon" class="text-grey-6">({{ WEAPONS[sheet.weapon].dice }})</span>
        </div>
      </div>
      <div class="col-6">
        <q-select
          v-if="canEdit"
          v-model="armorModel"
          :options="armorOptions"
          label="Armure"
          dense outlined color="accent"
          emit-value map-options clearable
          @update:model-value="patchField('armor', $event)"
        />
        <div v-else class="text-caption text-grey-4">
          Armure : {{ sheet.armor ? ARMORS[sheet.armor].label : '—' }}
        </div>
      </div>
    </div>

    <!-- Talent -->
    <div class="text-subtitle2 text-grey-4 q-mb-xs">Talent</div>
    <div class="q-mb-md">
      <q-select
        v-if="canEdit"
        v-model="talentModel"
        :options="talentOptions"
        label="Talent"
        dense outlined color="accent"
        emit-value map-options clearable
        @update:model-value="patchField('talent', $event)"
      />
      <div v-else-if="sheet.talent" class="text-caption text-grey-3">
        {{ TALENTS[sheet.talent].label }} — {{ TALENTS[sheet.talent].description }}
      </div>
      <div v-else class="text-caption text-grey-6">Aucun talent</div>
    </div>

    <!-- Magie -->
    <div class="row items-center q-mb-xs">
      <div class="text-subtitle2 text-grey-4">Magie</div>
      <q-toggle
        v-if="canEdit"
        v-model="magicModel"
        color="primary"
        dense
        class="q-ml-sm"
        @update:model-value="patchField('magicEnabled', $event)"
      />
    </div>
    <div v-if="sheet.magicEnabled" class="q-mb-md">
      <div v-if="canEdit" class="row q-col-gutter-xs">
        <div v-for="spell in SPELL_LIST" :key="spell.key" class="col-6">
          <q-checkbox
            :model-value="sheet.spells.includes(spell.key)"
            :label="spell.label"
            dense color="primary"
            @update:model-value="toggleSpell(spell.key, $event)"
          />
        </div>
      </div>
      <div v-else>
        <q-chip
          v-for="spellKey in sheet.spells"
          :key="spellKey"
          dense color="primary" text-color="white"
        >{{ SPELLS[spellKey].label }}</q-chip>
        <span v-if="sheet.spells.length === 0" class="text-caption text-grey-6">Aucun sort</span>
      </div>
    </div>

    <!-- Combat -->
    <div v-if="campaignId && inCombat" class="q-mb-md">
      <div class="text-subtitle2 text-grey-4 q-mb-xs">Combat</div>

      <!-- Cible info si présente -->
      <div v-if="target" class="target-info q-mb-xs">
        <q-icon name="mdi-target" color="negative" size="13px" />
        <span class="text-caption text-grey-3">vs {{ target.name }}</span>
        <span class="target-def-chip">Déf. {{ target.defense ?? '?' }}</span>
        <span v-if="target.currentHp !== undefined" class="text-caption text-grey-5">
          {{ target.currentHp }}/{{ target.maxHp ?? '?' }} PV
        </span>
      </div>

      <div class="row q-col-gutter-xs">
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="red-9" class="full-width"
            icon="close_fullscreen" label="Attaque mêlée"
            :loading="resolving"
            @click="resolveAttack('melee')"
          />
        </div>
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="red-7" class="full-width"
            icon="arrow_outward" label="Attaque distance"
            :loading="resolving"
            @click="resolveAttack('range')"
          />
        </div>
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="deep-orange-9" class="full-width"
            icon="mode_fan" :label="sheet.weapon ? `Dégâts (${WEAPONS[sheet.weapon].dice})` : 'Dégâts'"
            @click="sendRoll(rollDamageMelee(sheet), 'Dégâts mêlée')"
          />
        </div>
        <div v-if="sheet.weapon === 'arc'" class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="deep-orange-7" class="full-width"
            icon="mode_fan" label="Dégâts distance"
            @click="sendRoll(rollDamageRange(sheet), 'Dégâts distance')"
          />
        </div>
        <div v-if="sheet.magicEnabled" class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="purple-7" class="full-width"
            icon="auto_awesome" label="Sort"
            @click="sendRoll(rollSpell(sheet), 'Sort')"
          />
        </div>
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
import {
  parseSheet, WEAPONS, ARMORS, TALENTS, SPELLS, STAT_LABELS,
  type SimpleJdrSheet, type StatKey, type SpellKey
} from './types'
import {
  rollCheck,
  rollAttackMelee, rollAttackRange,
  rollDamageMelee, rollDamageRange,
  rollSpell
} from './diceFormulas'

const props = defineProps<{
  characterId: string
  inCombat: boolean | undefined
  target?: CombatTarget | null
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId?: string | null
  authorId?: string | null
}>()

const emit = defineEmits<{
  (e: 'updated', sheetData: string): void
}>()

const chatStore = ChatStore()
const combatStore = CombatStore()
const sheet = ref<SimpleJdrSheet>(parseSheet(props.sheetData))
const resolving = ref(false)

watch(() => props.sheetData, (val) => {
  sheet.value = parseSheet(val)
})

// ── Dice helpers ────────────────────────────────────────────────────
function d20(): number { return Math.floor(Math.random() * 20) + 1 }

function evalFormula(formula: string): { total: number; detail: string } {
  const m = formula.match(/^(\d+)d(\d+)([+-]\d+)?$/)
  if (!m) return { total: 0, detail: '?' }
  const count = parseInt(m[1]!)
  const sides = parseInt(m[2]!)
  const bonus = m[3] ? parseInt(m[3]) : 0
  const rolls: number[] = []
  for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1)
  const diceSum = rolls.reduce((a, b) => a + b, 0)
  const total = Math.max(1, diceSum + bonus)
  const rollPart = count === 1 ? `${rolls[0]}` : `[${rolls.join('+')}]=${diceSum}`
  const bonusPart = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : ''
  return { total, detail: `${rollPart}${bonusPart}` }
}

// ── Chat ────────────────────────────────────────────────────────────
async function sendRoll(formula: string, label: string) {
  if (!props.campaignId) return
  await chatStore.sendMessage(`/r ${formula} [${label}]`, props.campaignId, props.authorId)
}

async function rollStat(stat: StatKey) {
  await sendRoll(rollCheck(sheet.value, stat), STAT_LABELS[stat])
}

// ── Combat resolution ───────────────────────────────────────────────
async function resolveAttack(type: 'melee' | 'range') {
  if (!props.campaignId) return

  const t = props.target
  if (!t) {
    // No target: plain roll to chat
    const formula = type === 'melee' ? rollAttackMelee(sheet.value) : rollAttackRange(sheet.value)
    await sendRoll(formula, type === 'melee' ? 'Attaque mêlée' : 'Attaque distance')
    return
  }

  resolving.value = true
  try {
    const atkStat = type === 'melee' ? sheet.value.force : sheet.value.agilite
    const talentBonus = type === 'range' && sheet.value.talent === 'tireur' ? 2 : 0
    const die = d20()
    const total = die + atkStat + talentBonus
    const isNat20 = die === 20
    const isNat1 = die === 1
    const defense = t.defense ?? 10
    const hit = isNat20 || (!isNat1 && total >= defense)
    const typeLabel = type === 'melee' ? 'Attaque mêlée' : 'Attaque distance'
    const bonusStr = (atkStat + talentBonus) >= 0 ? `+${atkStat + talentBonus}` : `${atkStat + talentBonus}`

    let msg = `**${typeLabel}** vs *${t.name}* (Déf. ${defense}) — ${die}${bonusStr} = **${total}**`
    if (isNat20) msg += ' ⚡ **CRITIQUE !**'
    else if (isNat1) msg += ' 💀 Échec critique'
    else if (hit) msg += ' ✅ Touché'
    else msg += ' ❌ Raté'

    if (hit && t.characterId) {
      const dmgFormula = type === 'melee' ? rollDamageMelee(sheet.value) : rollDamageRange(sheet.value)
      const { total: rawDmg, detail: dmgDetail } = evalFormula(dmgFormula)
      let dmg = rawDmg
      if (isNat20) dmg = dmg * 2
      // Talent berserker: +2 dégâts si attaquant < 5 PV
      if (sheet.value.talent === 'berserker' && sheet.value.pvCurrent < 5) dmg += 2
      msg += ` — Dégâts : ${dmgDetail}${isNat20 ? ' ×2' : ''} = **${dmg}**`

      const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
      msg += ` (${t.name} : ${newHp}/${t.maxHp ?? '?'} PV)`

      // Apply to character sheet
      await api.put(`/character/${t.characterId}/sheet`, { pvCurrent: newHp })

      // Sync combat tracker HP
      if (combatStore.session && props.campaignId) {
        await combatStore.updateParticipant(
          props.campaignId,
          combatStore.session.id,
          t.participantId,
          { currentHp: newHp },
        )
      }

      if (newHp === 0) msg += ' 💀 **Inconscient !**'
    }

    await chatStore.sendMessage(msg, props.campaignId, props.authorId)
  } finally {
    resolving.value = false
  }
}

// ── Sheet mutations ─────────────────────────────────────────────────
const STATS: { key: StatKey; label: string }[] = [
  { key: 'force',   label: 'Force' },
  { key: 'agilite', label: 'Agilité' },
  { key: 'esprit',  label: 'Esprit' },
  { key: 'social',  label: 'Social' },
]

const SPELL_LIST = Object.entries(SPELLS).map(([key, val]) => ({ key: key as SpellKey, ...val }))

function formatStat(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`
}

const weaponModel = computed({ get: () => sheet.value.weapon, set: () => {} })
const armorModel = computed({ get: () => sheet.value.armor, set: () => {} })
const talentModel = computed({ get: () => sheet.value.talent, set: () => {} })
const magicModel = computed({ get: () => sheet.value.magicEnabled, set: () => {} })

const weaponOptions = Object.entries(WEAPONS).map(([k, v]) => ({ label: `${v.label} (${v.dice})`, value: k }))
const armorOptions = Object.entries(ARMORS).map(([k, v]) => ({ label: `${v.label} (+${v.defBonus} Déf)`, value: k }))
const talentOptions = Object.entries(TALENTS).map(([k, v]) => ({ label: `${v.label} — ${v.description}`, value: k }))

async function patchField(field: string, value: unknown) {
  await patch({ [field]: value })
}

async function adjustPv(delta: number) {
  await patch({ pvCurrent: sheet.value.pvCurrent + delta })
}

async function adjustMana(delta: number) {
  await patch({ manaCurrent: sheet.value.manaCurrent + delta })
}

async function toggleSpell(key: SpellKey, checked: boolean) {
  const spells = checked
    ? [...sheet.value.spells, key]
    : sheet.value.spells.filter((s) => s !== key)
  await patch({ spells })
}

async function patch(data: Record<string, unknown>) {
  try {
    const res = await api.put<{ sheetData: string }>(`/character/${props.characterId}/sheet`, data)
    if (res.data.sheetData) {
      sheet.value = parseSheet(res.data.sheetData)
      emit('updated', res.data.sheetData)
    }
  } catch (e) {
    console.error('Erreur mise à jour fiche', e)
  }
}
</script>

<style scoped>
.stat-card {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(139, 92, 246, 0.2);
  border-radius: 8px;
  position: relative;
}

.stat-edit-trigger {
  position: absolute;
  top: 3px;
  right: 3px;
  opacity: 0;
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.5);
  transition: opacity 0.15s;
}

.stat-card:hover .stat-edit-trigger {
  opacity: 1;
}

.dice-hint {
  position: absolute;
  bottom: 4px;
  right: 6px;
  opacity: 0;
  transition: opacity 0.15s;
  color: rgba(255, 255, 255, 0.4);
}

.stat-card:hover .dice-hint {
  opacity: 1;
}

.target-info {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(239, 68, 68, 0.06);
  border: 1px solid rgba(239, 68, 68, 0.15);
}

.target-def-chip {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
}
</style>
