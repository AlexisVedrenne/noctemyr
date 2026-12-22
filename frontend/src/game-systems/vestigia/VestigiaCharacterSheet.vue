<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { parseSheet, STAT_KEYS, statPool, weaponDice,
  WEAPON_TYPES,
  type VestigiaSheet, type StatKey, type VestigiaWeapon, type WeaponType } from './types'
import { ChatStore } from 'src/stores/chat'
import { CombatStore } from 'src/stores/combat'
import { CampaignStore } from 'src/stores/campaign'
import { readSheet, saveSheet } from '../core/sheetAccess'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import { useSystemI18n } from '../core/useSystemI18n'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { st } = useSystemI18n('vestigia')
const chatStore = ChatStore()
const combatStore = CombatStore()
const campaignStore = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const sheet = computed(() => parseSheet(props.sheetData))
const pool  = computed(() => statPool(sheet.value))

// Affinité locale pendant édition (évite spam patch à chaque keystroke)
const affinityDraft = ref<string>('')
watch(() => sheet.value.affinity, (v) => { affinityDraft.value = v ?? '' }, { immediate: true })

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',        current: s.pvCurrent,        max: s.pvMax,        color: 'hp'      },
      { key: 'endurance', current: s.enduranceCurrent, max: s.enduranceMax, color: 'default' },
    ],
  })
}, { immediate: true })

async function patch(fields: Partial<VestigiaSheet>) {
  try {
    const sheetData = await saveSheet({ characterId: String(props.characterId), tokenId: props.tokenId }, fields)
    if (sheetData) emit('updated', sheetData)
  } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
}

async function adjustPv(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
  await patch({ pvCurrent: next })
}

async function adjustEndurance(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.enduranceMax, sheet.value.enduranceCurrent + delta))
  await patch({ enduranceCurrent: next })
}

async function shortRest() {
  await patch({ enduranceCurrent: sheet.value.enduranceMax })
}

async function longRest() {
  await patch({ pvCurrent: sheet.value.pvMax, enduranceCurrent: sheet.value.enduranceMax })
}

const inProgressionMode = computed(() => pool.value.used >= pool.value.total)

async function adjustStat(key: StatKey, delta: number) {
  const cur = sheet.value[key]
  if (delta > 0) {
    if (!inProgressionMode.value) {
      // création : pool + cap 2
      if (pool.value.used >= pool.value.total || cur >= 2) return
    }
    // progression : pas de cap, pas de pool
  } else {
    if (cur <= 0) return
  }
  await patch({ [key]: cur + delta })
}

function canIncrease(key: StatKey) {
  if (inProgressionMode.value) return true
  return pool.value.used < pool.value.total && sheet.value[key] < 2
}

function canDecrease(key: StatKey) {
  return sheet.value[key] > 0
}

async function adjustPool(delta: number) {
  const next = Math.max(0, sheet.value.statPool + delta)
  await patch({ statPool: next })
}

async function adjustResistance(delta: number) {
  const next = Math.max(0, sheet.value.resistance + delta)
  await patch({ resistance: next })
}

async function commitAffinity() {
  const val = affinityDraft.value.trim() || null
  if (val !== sheet.value.affinity) await patch({ affinity: val })
}

// Pool d10 = 4 (base) + valeur stat
function poolFor(val: number) { return 4 + val }

async function rollStat(key: StatKey) {
  if (!props.campaignId) return
  const n = poolFor(sheet.value[key])
  const baseLabel = st(`stats.${key}`)

  let fullLabel = baseLabel
  if (combatStore.targetParticipantId && combatStore.session) {
    const target = combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId)
    if (target) {
      let resistance = 0
      if (target.characterId) {
        const targetSheet = readSheet({ characterId: target.characterId, tokenId: target.tokenId })
        if (targetSheet) {
          try { resistance = parseSheet(targetSheet).resistance } catch { resistance = 0 }
        }
      }
      fullLabel = resistance > 0
        ? `${st('vs', { label: baseLabel, name: target.name })}·R:${resistance}`
        : st('vs', { label: baseLabel, name: target.name })
    }
  }

  const rollPrefix = isMJ.value ? '/sr' : '/r'
  await chatStore.sendMessage(`${rollPrefix} ${n}d10 [${fullLabel}]`, props.campaignId, String(props.authorId))
}

// --- Armes ---
const weaponDraft = ref<{ name: string; type: WeaponType }>({ name: '', type: 'standard' })

async function addWeapon() {
  if (!weaponDraft.value.name.trim()) return
  const newWeapon: VestigiaWeapon = {
    id: crypto.randomUUID(),
    name: weaponDraft.value.name.trim(),
    type: weaponDraft.value.type,
  }
  await patch({ weapons: [...sheet.value.weapons, newWeapon] })
  weaponDraft.value = { name: '', type: 'standard' }
}

async function removeWeapon(id: string) {
  await patch({ weapons: sheet.value.weapons.filter(w => w.id !== id) })
}

async function rollWeapon(w: VestigiaWeapon) {
  if (!props.campaignId) return
  const campaignId = props.campaignId

  const target = (combatStore.targetParticipantId && combatStore.session)
    ? combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId) ?? null
    : null

  const dice = weaponDice(w)
  const label = target
    ? st('damageOn', { weapon: w.name, name: target.name })
    : st('damage', { weapon: w.name })

  const msg = await chatStore.sendMessage(
    `${isMJ.value ? '/sr' : '/r'} ${dice} [${label}]`,
    campaignId,
    String(props.authorId),
  )

  const total = msg?.diceTotal
  console.log('[Vestigia] rollWeapon total:', total, '| target:', target?.name, target?.id, '| session:', combatStore.session?.id, '| msg:', msg)
  if (!total || total <= 0 || !target || !combatStore.session) {
    console.warn('[Vestigia] rollWeapon guard failed — total:', total, 'target:', target, 'session:', combatStore.session)
    return
  }

  // Met à jour participant.currentHp (combat panel)
  const newCombatHp = Math.max(0, target.currentHp - total)
  console.log('[Vestigia] updateParticipant →', { campaignId, sessionId: combatStore.session.id, participantId: target.id, currentHpBefore: target.currentHp, total, newCombatHp })
  try {
    await combatStore.updateParticipant(campaignId, combatStore.session.id, target.id, { currentHp: newCombatHp })
    console.log('[Vestigia] updateParticipant OK — participant now:', combatStore.session?.participants.find(p => p.id === target.id))
  } catch (e) {
    console.error('[Vestigia] updateParticipant FAILED', e)
  }

  // Met à jour sheetData.pvCurrent si le participant a un personnage
  if (target.characterId) {
    const ref = { characterId: target.characterId, tokenId: target.tokenId }
    const current = readSheet(ref)
    if (current) {
      try {
        const newPv = Math.max(0, parseSheet(current).pvCurrent - total)
        await saveSheet(ref, { pvCurrent: newPv })
      } catch { /* non bloquant */ }
    }
  }
}

const weaponTypeOptions = computed(() => WEAPON_TYPES.map(wt => ({ label: st(`weaponTypes.${wt}`), value: wt })))
</script>

<template>
  <div class="vestigia-sheet" :class="{ compact }">

    <!-- MODE COMPACT : barres seules -->
    <template v-if="compact">
      <div class="compact-resources">
        <div class="resource-row">
          <q-icon name="mdi-heart" color="red-4" size="14px" />
          <q-linear-progress
            :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
            color="red-6" track-color="grey-9" rounded size="10px" class="flex-1"
          />
          <span class="res-label">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
        </div>
        <div class="resource-row">
          <q-icon name="mdi-lightning-bolt" color="amber-4" size="14px" />
          <q-linear-progress
            :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
            color="amber-6" track-color="grey-9" rounded size="10px" class="flex-1"
          />
          <span class="res-label">{{ sheet.enduranceCurrent }}/{{ sheet.enduranceMax }}</span>
        </div>
      </div>
    </template>

    <!-- MODE FULL -->
    <template v-else>

      <!-- ═══ MODE COMBAT ═══ -->
      <template v-if="inCombat">

        <!-- Ressources combat : grandes barres + boutons +/- proéminents -->
        <div class="combat-resources">
          <div class="combat-resource-block">
            <div class="combat-res-top">
              <q-icon name="mdi-heart" color="red-4" size="16px" />
              <span class="combat-res-name">{{ st('hp') }}</span>
              <span class="combat-res-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
            </div>
            <q-linear-progress
              :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
              color="red-6" track-color="grey-9" rounded size="16px" class="q-mb-xs"
            />
            <div v-if="canEdit" class="combat-res-controls">
              <q-btn unelevated round icon="mdi-minus" size="sm" color="red-8"  @click="adjustPv(-1)" />
              <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustPv(+1)" />
            </div>
          </div>

          <div class="combat-resource-block">
            <div class="combat-res-top">
              <q-icon name="mdi-lightning-bolt" color="amber-4" size="16px" />
              <span class="combat-res-name">{{ st('endurance') }}</span>
              <span class="combat-res-value">{{ sheet.enduranceCurrent }} / {{ sheet.enduranceMax }}</span>
            </div>
            <q-linear-progress
              :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
              color="amber-6" track-color="grey-9" rounded size="16px" class="q-mb-xs"
            />
            <div v-if="canEdit" class="combat-res-controls">
              <q-btn unelevated round icon="mdi-minus" size="sm" color="amber-9" @click="adjustEndurance(-1)" />
              <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustEndurance(+1)" />
            </div>
          </div>
        </div>

        <!-- Bandeau combat : Affinité + Résistance + Court repos -->
        <div class="combat-strip">
          <div v-if="sheet.affinity" class="combat-affinity">
            <q-icon name="mdi-star-four-points" color="purple-4" size="13px" />
            <span>{{ sheet.affinity }}</span>
          </div>
          <div v-if="canEdit || sheet.resistance > 0" class="combat-resist">
            <q-icon name="mdi-shield-half-full" color="blue-3" size="13px" />
            <template v-if="canEdit">
              <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-6"
                :disable="sheet.resistance <= 0" @click="adjustResistance(-1)" />
              <span class="combat-resist-val">{{ sheet.resistance }}</span>
              <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-5"
                @click="adjustResistance(+1)" />
            </template>
            <span v-else class="combat-resist-val">{{ sheet.resistance }}</span>
          </div>
          <q-btn v-if="canEdit" flat dense no-caps size="xs" icon="mdi-lightning-bolt"
            :label="st('shortRest')" color="amber-5" class="combat-rest-btn"
            @click="shortRest">
            <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
          </q-btn>
        </div>

        <!-- Stats combat : clic = roll, pas d'édition -->
        <div class="combat-stats">
          <div
            v-for="key in STAT_KEYS" :key="key"
            class="combat-stat-row"
            :class="{ 'cursor-pointer': !!campaignId }"
            @click="campaignId ? rollStat(key) : undefined"
          >
            <span class="combat-stat-name">{{ st(`stats.${key}`) }}</span>
            <div class="combat-stat-pips">
              <div v-for="n in 6" :key="n" class="stat-pip" :class="{ filled: n <= sheet[key] }" />
            </div>
            <span class="combat-pool-btn">
              {{ poolFor(sheet[key]) }}d10
              <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="11px" />
            </span>
          </div>
        </div>

        <!-- Armes combat : roll uniquement -->
        <template v-if="sheet.weapons.length > 0">
          <div class="section-title" style="margin-top: 12px;">{{ st('weapons') }}</div>
          <div class="combat-stats">
            <div
              v-for="w in sheet.weapons" :key="w.id"
              class="combat-stat-row"
              :class="{ 'cursor-pointer': !!campaignId && !!weaponDice(w) }"
              @click="campaignId && weaponDice(w) ? rollWeapon(w) : undefined"
            >
              <span class="combat-stat-name">{{ w.name }}</span>
              <span class="combat-weapon-type">{{ st(`weaponTypes.${w.type}`) }}</span>
              <span v-if="weaponDice(w)" class="combat-pool-btn">
                {{ weaponDice(w) }}
                <q-icon v-if="!!campaignId" name="mdi-sword" size="11px" />
              </span>
              <span v-else class="combat-weapon-nodice">{{ st('gmDecides') }}</span>
            </div>
          </div>
        </template>

      </template>

      <!-- ═══ MODE NORMAL ═══ -->
      <template v-else>

        <!-- Ressources -->
        <div class="section resources-section">
          <div class="resource-block">
            <div class="resource-header">
              <q-icon name="mdi-heart" color="red-4" />
              <span class="resource-name">{{ st('hp') }}</span>
              <span class="resource-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
            </div>
            <q-linear-progress
              :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
              color="red-6" track-color="grey-9" rounded size="14px"
            />
            <div v-if="canEdit" class="resource-controls">
              <q-btn flat round dense icon="mdi-minus" size="sm" color="red-4"  @click="adjustPv(-1)" />
              <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustPv(+1)" />
            </div>
          </div>

          <div class="resource-block">
            <div class="resource-header">
              <q-icon name="mdi-lightning-bolt" color="amber-4" />
              <span class="resource-name">{{ st('endurance') }}</span>
              <span class="resource-value">{{ sheet.enduranceCurrent }} / {{ sheet.enduranceMax }}</span>
            </div>
            <q-linear-progress
              :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
              color="amber-6" track-color="grey-9" rounded size="14px"
            />
            <div v-if="canEdit" class="resource-controls">
              <q-btn flat round dense icon="mdi-minus" size="sm" color="amber-4"  @click="adjustEndurance(-1)" />
              <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustEndurance(+1)" />
            </div>
          </div>
        </div>

        <!-- Repos -->
        <div v-if="canEdit" class="section rest-section">
          <q-btn flat dense no-caps class="rest-btn" icon="mdi-lightning-bolt" :label="st('shortRest')"
            color="amber-4" @click="shortRest">
            <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
          </q-btn>
          <q-btn flat dense no-caps class="rest-btn" icon="mdi-weather-night" :label="st('longRest')"
            color="blue-3" @click="longRest">
            <q-tooltip>{{ st('longRestTip') }}</q-tooltip>
          </q-btn>
        </div>

        <!-- Attributs -->
        <div class="section">
          <div class="section-title">
            {{ st('attributes') }}
            <template v-if="canEdit && inProgressionMode">
              <q-badge color="purple-9" class="pool-badge">
                <q-icon name="mdi-arrow-up-bold" size="10px" /> {{ st('freeProgression') }}
              </q-badge>
              <div class="pool-edit-row">
                <span class="pool-edit-label">{{ st('creationPool') }}</span>
                <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                  :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
                <span class="pool-edit-val">{{ sheet.statPool }}</span>
                <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
                  @click.stop="adjustPool(+1)" />
              </div>
            </template>
            <template v-else-if="canEdit">
              <q-badge :color="pool.used > pool.total ? 'negative' : 'grey-8'" class="pool-badge">
                {{ st('pointsLeft', { n: pool.total - pool.used }) }}
              </q-badge>
              <div class="pool-edit-row">
                <span class="pool-edit-label">{{ st('pool') }}</span>
                <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                  :disable="sheet.statPool <= pool.used" @click.stop="adjustPool(-1)" />
                <span class="pool-edit-val">{{ sheet.statPool }}</span>
                <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
                  @click.stop="adjustPool(+1)" />
              </div>
            </template>
            <q-badge v-else
              :color="pool.used > pool.total ? 'negative' : pool.used === pool.total ? 'green-9' : 'grey-8'"
              class="pool-badge">{{ st('pointsLeft', { n: pool.total - pool.used }) }}</q-badge>
          </div>
          <div class="stats-grid">
            <div v-for="key in STAT_KEYS" :key="key" class="stat-row"
              :class="{ 'cursor-pointer': !!campaignId }"
              @click="campaignId ? rollStat(key) : undefined">
              <div class="stat-info">
                <div class="stat-name-row">
                  <span class="stat-name">{{ st(`stats.${key}`) }}</span>
                  <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="12px" class="roll-hint" />
                  <q-tooltip v-if="!!campaignId">{{ st('rollTip', { formula: `${poolFor(sheet[key])}d10` }) }}</q-tooltip>
                </div>
                <span class="stat-cover">{{ st(`covers.${key}`) }}</span>
              </div>
              <div class="stat-right">
                <span class="pool-hint">{{ poolFor(sheet[key]) }}d10</span>
                <template v-if="canEdit">
                  <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                    :disable="!canDecrease(key)" @click.stop="adjustStat(key, -1)" />
                  <div class="stat-pip-row" @click.stop>
                    <div v-for="n in 6" :key="n" class="stat-pip"
                      :class="{ filled: n <= sheet[key], possible: canEdit && n === sheet[key] + 1 && canIncrease(key) }"
                      @click="canEdit && n > sheet[key] ? adjustStat(key, n - sheet[key]) : canEdit && n <= sheet[key] ? adjustStat(key, n - sheet[key]) : null" />
                  </div>
                  <q-btn flat round dense icon="mdi-plus" size="xs" color="purple-4"
                    :disable="!canIncrease(key)" @click.stop="adjustStat(key, +1)" />
                </template>
                <template v-else>
                  <div class="stat-pip-row">
                    <div v-for="n in 6" :key="n" class="stat-pip" :class="{ filled: n <= sheet[key] }" />
                  </div>
                </template>
                <span class="stat-val">{{ sheet[key] }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Affinité -->
        <div class="section affinity-section">
          <div class="section-title">{{ st('affinity') }}</div>
          <q-input v-if="canEdit" v-model="affinityDraft" dense outlined dark
            :placeholder="st('affinityPlaceholder')" :aria-label="st('affinity')" class="affinity-input"
            @blur="commitAffinity" @keyup.enter="commitAffinity" />
          <template v-else>
            <div v-if="sheet.affinity" class="affinity-chip">
              <q-icon name="mdi-star-four-points" color="purple-4" size="16px" />
              {{ sheet.affinity }}
            </div>
            <div v-else class="affinity-empty">{{ st('noAffinity') }}</div>
          </template>
        </div>

        <!-- Résistance -->
        <div v-if="canEdit || sheet.resistance > 0" class="section resist-section">
          <div class="section-title">{{ st('resistance') }}</div>
          <div class="resist-row">
            <q-icon name="mdi-shield-half-full" color="blue-3" size="18px" />
            <span class="resist-desc">{{ st('resistanceSource') }}</span>
            <template v-if="canEdit">
              <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                :disable="sheet.resistance <= 0" @click="adjustResistance(-1)" />
              <span class="resist-val-edit">{{ sheet.resistance }}</span>
              <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-4"
                @click="adjustResistance(+1)" />
            </template>
            <q-badge v-else color="blue-8" class="resist-val">{{ sheet.resistance }}</q-badge>
          </div>
        </div>

        <!-- Armes -->
        <div class="section">
          <div class="section-title">{{ st('weapons') }}</div>

          <!-- Liste -->
          <div v-for="w in sheet.weapons" :key="w.id" class="weapon-row"
            :class="{ 'cursor-pointer': !!campaignId }"
            @click="campaignId ? rollWeapon(w) : undefined"
          >
            <span class="weapon-name">{{ w.name }}</span>
            <span class="weapon-dice-tag">
              {{ weaponDice(w) }}
              <q-icon v-if="!!campaignId" name="mdi-dice-d6" size="11px" />
            </span>
            <q-tooltip v-if="!!campaignId">{{ st('rollDamageTip', { formula: weaponDice(w) }) }}</q-tooltip>
            <q-btn v-if="canEdit"
              flat round dense icon="mdi-close" size="xs" color="grey-6"
              :aria-label="st('removeWeapon', { name: w.name })"
              @click.stop="removeWeapon(w.id)" />
          </div>
          <div v-if="sheet.weapons.length === 0 && !canEdit" class="weapon-empty">{{ st('noWeapon') }}</div>

          <!-- Formulaire ajout -->
          <div v-if="canEdit" class="weapon-add-form">
            <q-input
              v-model="weaponDraft.name"
              dense outlined dark :placeholder="st('weaponName')" :aria-label="st('weaponName')"
              class="weapon-name-input"
              @keyup.enter="addWeapon"
            />
            <q-select
              v-model="weaponDraft.type"
              :options="weaponTypeOptions"
              emit-value map-options
              dense outlined dark :aria-label="st('weaponType')"
              class="weapon-type-select"
            />
            <q-btn flat round dense icon="mdi-plus" color="green-4"
              :aria-label="st('addWeapon')"
              :disable="!weaponDraft.name.trim()"
              @click="addWeapon" />
          </div>
        </div>

      </template>

    </template>
  </div>
</template>

<style scoped lang="scss">
.vestigia-sheet {
  padding: 4px 0;
  color: var(--sh-ink);
  font-family: var(--sh-font);
}

.section {
  margin-bottom: 16px;
}

.section-title {
  font-family: var(--sh-title-font);
  font-size: 1.05rem;
  font-weight: 400;
  line-height: 1.2;
  color: var(--sh-ink);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

// --- Ressources ---
.resources-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.resource-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.resource-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.resource-name {
  flex: 1;
  font-weight: 500;
}

.resource-value {
  font-weight: 600;
  font-size: 13px;
  color: var(--sh-ink);
}

.resource-controls {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 2px;
}

.resist-val {
  font-size: 13px;
  font-weight: 700;
}

// --- Stats ---
.pool-badge {
  font-family: var(--sh-font);
  font-size: 10px;
}

.pool-edit-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.pool-edit-label {
  font-size: 11px;
  color: var(--sh-ink-faint);
  margin-right: 2px;
}

.pool-edit-val {
  font-size: 12px;
  font-weight: 700;
  min-width: 18px;
  text-align: center;
  color: var(--sh-ink-muted);
}

.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  min-width: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.stat-name-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.stat-name {
  font-size: 13px;
  font-weight: 600;
}

.roll-hint {
  color: var(--sh-ink-faint);
  opacity: 0.6;
  transition: opacity 0.15s;
}

.stat-row:hover .roll-hint {
  opacity: 1;
  color: var(--sh-accent);
}

.stat-cover {
  font-size: 11px;
  color: var(--sh-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.pool-hint {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 28px;
  text-align: right;
}

.stat-pip-row {
  display: flex;
  gap: 3px;
}

.stat-pip {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.2);
  transition: background 0.15s;
  cursor: default;

  &.filled {
    background: var(--sh-accent);
    border-color: var(--sh-accent);
  }

  &.possible {
    border-color: color-mix(in srgb, var(--sh-accent) 55%, transparent);
    background: color-mix(in srgb, var(--sh-accent) 15%, transparent);
    cursor: pointer;
  }
}

.stat-val {
  font-size: 1.05rem;
  font-weight: 700;
  min-width: 16px;
  text-align: center;
}

// Narrow sheet (phone, combat side panel): name and covered actions on one line, dice / dots /
// − + below, bigger dots for a finger.
@container sheet (max-width: 440px) {
  .stat-row { flex-wrap: wrap; row-gap: 6px; }
  .stat-info { flex-basis: 100%; }
  .stat-cover { white-space: normal; }
  .stat-right { width: 100%; justify-content: flex-end; gap: 6px; }
  .stat-pip-row { gap: 6px; }
  .stat-pip { width: 14px; height: 14px; }
  .weapon-type-select { width: auto; flex: 1; }
}

// --- Affinité ---
.affinity-section {
  margin-bottom: 4px;
}

.affinity-input {
  font-size: 13px;
}

.affinity-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(156, 39, 176, 0.15);
  border: 1px solid rgba(156, 39, 176, 0.4);
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 500;
  color: #ce93d8;
}

.affinity-empty {
  font-size: 12px;
  color: var(--sh-ink-muted);
  font-style: italic;
}

// --- Repos ---
.rest-section {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
}

.rest-btn {
  flex: 1;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 12px;
}

// --- Résistance éditable ---
.resist-section {
  margin-bottom: 4px;
}

.resist-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.resist-desc {
  flex: 1;
  font-size: 13px;
  color: var(--sh-ink-muted);
}

.resist-val-edit {
  font-size: 15px;
  font-weight: 700;
  min-width: 20px;
  text-align: center;
  color: #90caf9;
}

// --- Mode combat ---
.combat-resources {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 12px;
}

.combat-resource-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.combat-res-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.combat-res-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
}

.combat-res-value {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--sh-ink);
}

.combat-res-controls {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.combat-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  flex-wrap: wrap;
}

.combat-affinity {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #ce93d8;
  font-weight: 500;
}

.combat-resist {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #90caf9;
}

.combat-resist-val {
  font-size: 14px;
  font-weight: 700;
  color: #90caf9;
}

.combat-rest-btn {
  margin-left: auto;
  font-size: 11px;
}

.combat-stats {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.combat-stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  transition: background 0.15s, border-color 0.15s;

  &:hover {
    border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent);
    background: color-mix(in srgb, var(--sh-accent) 6%, transparent);
  }
}

.combat-stat-name {
  font-size: 13px;
  font-weight: 600;
  width: 90px;
  flex-shrink: 0;
}

.combat-stat-pips {
  display: flex;
  gap: 3px;
  flex: 1;
}

.combat-pool-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--sh-accent);
  background: color-mix(in srgb, var(--sh-accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--sh-accent) 35%, transparent);
  border-radius: 12px;
  padding: 2px 8px;
  flex-shrink: 0;
  transition: background 0.15s;

  .combat-stat-row:hover & {
    background: var(--sh-accent);
    color: var(--sh-accent-ink);
  }
}

// --- Armes (mode normal) ---
.weapon-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  margin-bottom: 4px;
}

.weapon-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.weapon-dice-tag {
  font-size: 11px;
  font-weight: 700;
  color: #ef9a9a;
  background: rgba(239, 83, 80, 0.12);
  border: 1px solid rgba(239, 83, 80, 0.25);
  border-radius: 10px;
  padding: 1px 7px;
  flex-shrink: 0;
}

.weapon-empty {
  font-size: 12px;
  color: var(--sh-ink-muted);
  font-style: italic;
  padding: 4px 8px;
}

.weapon-add-form {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.weapon-name-input {
  flex: 1;
  min-width: 100px;
}

.weapon-type-select {
  width: 140px;
  flex-shrink: 0;
}

.weapon-custom-dice {
  width: 70px;
  flex-shrink: 0;
}

// --- Armes (mode combat) ---
.combat-weapon-type {
  flex: 1;
  font-size: 11px;
  color: var(--sh-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.combat-weapon-nodice {
  font-size: 11px;
  color: var(--sh-ink-faint);
  font-style: italic;
  flex-shrink: 0;
}

// --- Mode compact ---
.compact-resources {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.resource-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.flex-1 { flex: 1; }

.res-label {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 40px;
  text-align: right;
}
</style>
