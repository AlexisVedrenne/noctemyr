<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import {
  parseSheet, STAT_ICONS, MUTATIONS, TECHNIQUES,
  WEAPON_PRESETS, INGREDIENT_ICONS,
  fatigueThreshold, radiationColor, nextMutationThreshold,
  type LesCendresSheet, type StatKey, type MutationKey, type TechniqueKey,
  type LesCendresWeapon, type WeaponType,
} from './types'
import { ChatStore } from 'src/stores/chat'
import { CombatStore } from 'src/stores/combat'
import { CampaignStore } from 'src/stores/campaign'
import { readSheet, saveSheet } from '../core/sheetAccess'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import { useSystemI18n } from '../core/useSystemI18n'

const props = defineProps<SheetComponentProps>()
const emit  = defineEmits<SheetComponentEmits>()

const { st } = useSystemI18n('les-cendres')
const chatStore      = ChatStore()
const combatStore    = CombatStore()
const campaignStore  = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const sheet = computed(() => parseSheet(props.sheetData))

const STAT_KEYS: StatKey[] = ['muscle', 'instinct', 'debrouille', 'gueule', 'cran']

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',         current: s.pvCurrent,  max: s.pvMax,  color: 'hp'      },
      { key: 'eau',        current: s.eau,         max: 5,        color: 'default' },
      { key: 'nourriture', current: s.nourriture,  max: 5,        color: 'default' },
      { key: 'medecine',   current: s.medecine,    max: 3,        color: 'default' },
    ],
  })
}, { immediate: true })

// ─── API ──────────────────────────────────────────────────────────────────────

async function patch(fields: Partial<LesCendresSheet>) {
  try {
    const sheetData = await saveSheet({ characterId: String(props.characterId), tokenId: props.tokenId }, fields)
    if (sheetData) emit('updated', sheetData)
  } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
}

// ─── Stats ────────────────────────────────────────────────────────────────────

const statPool = computed(() => {
  const s = sheet.value
  const used = s.muscle + s.instinct + s.debrouille + s.gueule + s.cran
  // chaque stat part de 0 → pool = somme - nb_stats * (-1 min) donc total = statPool + 5 (5 stats à -1)
  return { used: used + 5, total: sheet.value.statPool + 5 }
})

const inProgressionMode = computed(() => statPool.value.used >= statPool.value.total)

async function adjustStat(key: StatKey, delta: number) {
  const cur = sheet.value[key]
  const next = cur + delta
  if (next < -1 || next > 3) return
  if (!inProgressionMode.value && delta > 0 && (statPool.value.used >= statPool.value.total || cur >= 2)) return
  if (delta < 0 && cur <= -1) return
  await patch({ [key]: next })
}

function canIncrease(key: StatKey) {
  if (sheet.value[key] >= 3) return false
  if (inProgressionMode.value) return true
  return statPool.value.used < statPool.value.total && sheet.value[key] < 2
}

function canDecrease(key: StatKey) {
  return sheet.value[key] > -1
}

async function adjustPool(delta: number) {
  await patch({ statPool: Math.max(0, sheet.value.statPool + delta) })
}

function modLabel(val: number): string {
  return val >= 0 ? `+${val}` : `${val}`
}

function rollFormula(mod: number): string {
  if (mod === 0) return '2d6'
  if (mod > 0)  return `2d6+${mod}`
  return `2d6-${Math.abs(mod)}`
}

async function rollStat(key: StatKey) {
  if (!props.campaignId) return
  const mod   = sheet.value[key]
  const label = st(`statNames.${key}`)
  const prefix = isMJ.value ? '/sr' : '/r'
  await chatStore.sendMessage(`${prefix} ${rollFormula(mod)} [${label}]`, props.campaignId, String(props.authorId))
}

// ─── PV ───────────────────────────────────────────────────────────────────────

async function adjustPv(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
  await patch({ pvCurrent: next })
}

// ─── Ressources survie ────────────────────────────────────────────────────────

async function adjustResource(key: 'eau' | 'nourriture' | 'medecine', delta: number) {
  const max = key === 'medecine' ? 3 : 5
  const next = Math.max(0, Math.min(max, sheet.value[key] + delta))
  await patch({ [key]: next })
}

async function useMedicine() {
  const s = sheet.value
  if (s.medecine <= 0) return
  const healCap = Math.ceil(s.pvMax / 2)
  await patch({
    medecine:  s.medecine - 1,
    pvCurrent: Math.max(s.pvCurrent, Math.min(s.pvMax, healCap)),
    fatigue:   Math.max(0, s.fatigue - 3),
  })
}

// ─── Fatigue / Radiation ──────────────────────────────────────────────────────

async function adjustFatigue(delta: number) {
  const next = Math.max(0, Math.min(10, sheet.value.fatigue + delta))
  await patch({ fatigue: next })
}

async function adjustRadiation(delta: number) {
  const next = Math.max(0, Math.min(20, sheet.value.radiation + delta))
  await patch({ radiation: next })
}

// ─── Repos ────────────────────────────────────────────────────────────────────

async function shortRest() {
  const next = Math.max(0, sheet.value.fatigue - 2)
  await patch({ fatigue: next })
}

async function longRest() {
  const next = Math.max(0, sheet.value.fatigue - 5)
  await patch({ pvCurrent: sheet.value.pvMax, fatigue: next })
}

// ─── Armure ───────────────────────────────────────────────────────────────────

async function adjustArmor(delta: number) {
  const next = Math.max(0, Math.min(5, sheet.value.armorBonus + delta))
  await patch({ armorBonus: next })
}

// ─── Armes ────────────────────────────────────────────────────────────────────

const weaponDraft = ref({ name: '', type: 'melee' as WeaponType, damage: '1d6', ammoMax: 0 })
const showWeaponForm = ref(false)

const WEAPON_TYPE_OPTIONS = computed(() => (['melee', 'ranged', 'explosive'] as const).map((value) => ({ label: st(`weaponType.${value}`), value })))

function applyPreset(preset: typeof WEAPON_PRESETS[number]) {
  weaponDraft.value.name    = st(`presets.${preset.key}`)
  weaponDraft.value.type    = preset.type
  weaponDraft.value.damage  = preset.damage
  weaponDraft.value.ammoMax = preset.ammoMax
}

async function addWeapon() {
  if (!weaponDraft.value.name.trim()) return
  const w: LesCendresWeapon = {
    id:      crypto.randomUUID(),
    name:    weaponDraft.value.name.trim(),
    type:    weaponDraft.value.type,
    damage:  weaponDraft.value.damage || '1d6',
    ammo:    weaponDraft.value.ammoMax,
    ammoMax: weaponDraft.value.ammoMax,
  }
  await patch({ weapons: [...sheet.value.weapons, w] })
  weaponDraft.value = { name: '', type: 'melee', damage: '1d6', ammoMax: 0 }
  showWeaponForm.value = false
}

async function removeWeapon(id: string) {
  await patch({ weapons: sheet.value.weapons.filter(w => w.id !== id) })
}

async function adjustAmmo(id: string, delta: number) {
  const updated = sheet.value.weapons.map(w => {
    if (w.id !== id) return w
    return { ...w, ammo: Math.max(0, Math.min(w.ammoMax, w.ammo + delta)) }
  })
  await patch({ weapons: updated })
}

async function rollWeapon(w: LesCendresWeapon) {
  if (!props.campaignId) return
  const target = (combatStore.targetParticipantId && combatStore.session)
    ? combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId) ?? null
    : null
  const label = target ? st('damageOn', { weapon: w.name, name: target.name }) : st('damage', { weapon: w.name })
  const prefix = isMJ.value ? '/sr' : '/r'
  const msg = await chatStore.sendMessage(`${prefix} ${w.damage} [${label}]`, props.campaignId, String(props.authorId))

  const total = msg?.diceTotal
  if (!total || total <= 0 || !target || !combatStore.session) return

  try {
    await combatStore.updateParticipant(props.campaignId, combatStore.session.id, target.id, {
      currentHp: Math.max(0, target.currentHp - total),
    })
  } catch { /* non bloquant */ }

  if (target.characterId) {
    const ref = { characterId: target.characterId, tokenId: target.tokenId }
    const current = readSheet(ref)
    if (current) {
      try {
        await saveSheet(ref, { pvCurrent: Math.max(0, parseSheet(current).pvCurrent - total) })
      } catch { /* non bloquant */ }
    }
  }
}

function weaponIcon(type: WeaponType) {
  if (type === 'ranged')    return 'mdi-pistol'
  if (type === 'explosive') return 'mdi-bomb'
  return 'mdi-knife'
}

// ─── Ingrédients ──────────────────────────────────────────────────────────────

type IngKey = 'ferraille' | 'tissu' | 'chimique' | 'electronique'
const ING_KEYS: IngKey[] = ['ferraille', 'tissu', 'chimique', 'electronique']

async function adjustIngredient(key: IngKey, delta: number) {
  const cur = sheet.value.ingredients[key]
  const next = Math.max(0, cur + delta)
  await patch({ ingredients: { ...sheet.value.ingredients, [key]: next } })
}

// ─── Mutations ────────────────────────────────────────────────────────────────

async function toggleMutation(key: MutationKey) {
  if (!props.canEdit) return
  const has = sheet.value.mutations.includes(key)
  const next = has
    ? sheet.value.mutations.filter(m => m !== key)
    : [...sheet.value.mutations, key]
  await patch({ mutations: next })
}

// ─── Techniques ───────────────────────────────────────────────────────────────

async function toggleTechnique(key: TechniqueKey) {
  if (!props.canEdit) return
  const has = sheet.value.techniques.includes(key)
  const next = has
    ? sheet.value.techniques.filter(t => t !== key)
    : [...sheet.value.techniques, key]
  await patch({ techniques: next })
}

// ─── Notes ────────────────────────────────────────────────────────────────────

const notesDraft = ref('')
watch(() => sheet.value.notes, (v) => { notesDraft.value = v ?? '' }, { immediate: true })
async function commitNotes() {
  if (notesDraft.value !== sheet.value.notes) await patch({ notes: notesDraft.value })
}

const activeTab = ref('statut')
</script>

<template>
  <div class="lc-sheet" :class="{ compact }">

    <!-- ═══════════════ MODE COMPACT ═══════════════ -->
    <template v-if="compact">
      <div class="compact-resources">
        <!-- PV -->
        <div class="resource-row">
          <q-icon name="mdi-heart" color="red-4" size="14px" />
          <q-linear-progress
            :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
            color="red-6" track-color="grey-9" rounded size="10px" class="flex-1"
          />
          <span class="res-label">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
        </div>
        <!-- Eau -->
        <div class="resource-row">
          <q-icon name="mdi-water" color="blue-4" size="14px" />
          <q-linear-progress :value="sheet.eau / 5" color="blue-6" track-color="grey-9" rounded size="10px" class="flex-1" />
          <span class="res-label">{{ sheet.eau }}/5</span>
        </div>
        <!-- Nourriture -->
        <div class="resource-row">
          <q-icon name="mdi-food-apple" color="green-4" size="14px" />
          <q-linear-progress :value="sheet.nourriture / 5" color="green-6" track-color="grey-9" rounded size="10px" class="flex-1" />
          <span class="res-label">{{ sheet.nourriture }}/5</span>
        </div>
        <!-- Médecine -->
        <div class="resource-row">
          <q-icon name="mdi-medical-bag" color="teal-4" size="14px" />
          <q-linear-progress :value="sheet.medecine / 3" color="teal-6" track-color="grey-9" rounded size="10px" class="flex-1" />
          <span class="res-label">{{ sheet.medecine }}/3</span>
        </div>
        <!-- Fatigue -->
        <div class="resource-row">
          <q-icon name="mdi-sleep" color="orange-4" size="14px" />
          <q-linear-progress :value="sheet.fatigue / 10" color="orange-6" track-color="grey-9" rounded size="10px" class="flex-1" />
          <span class="res-label">{{ sheet.fatigue }}/10</span>
        </div>
        <!-- Radiation -->
        <div class="resource-row">
          <q-icon name="mdi-radioactive" :style="{ color: radiationColor(sheet.radiation) }" size="14px" />
          <q-linear-progress :value="sheet.radiation / 20" color="lime-6" track-color="grey-9" rounded size="10px" class="flex-1" />
          <span class="res-label">{{ sheet.radiation }}/20</span>
        </div>
      </div>
    </template>

    <!-- ═══════════════ MODE FULL ═══════════════ -->
    <template v-else>

      <!-- ══ MODE COMBAT ══ -->
      <template v-if="inCombat">

        <!-- PV -->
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
              <q-btn unelevated round icon="mdi-minus" size="sm" color="red-8"   @click="adjustPv(-1)" />
              <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustPv(+1)" />
            </div>
          </div>
        </div>

        <!-- Ressources survie condensées -->
        <div class="combat-strip">
          <div v-for="(icon, key) in { eau: 'mdi-water', nourriture: 'mdi-food-apple', medecine: 'mdi-medical-bag' }"
            :key="key" class="combat-res-mini">
            <q-icon :name="icon" size="12px" />
            <span>{{ sheet[key as 'eau' | 'nourriture' | 'medecine'] }}</span>
          </div>
          <div class="combat-res-mini" :style="{ color: sheet.fatigue >= 6 ? '#ff7043' : sheet.fatigue >= 3 ? '#ffa726' : '#9e9e9e' }">
            <q-icon name="mdi-sleep" size="12px" />
            <span>{{ sheet.fatigue }}</span>
          </div>
          <div class="combat-res-mini" :style="{ color: radiationColor(sheet.radiation) }">
            <q-icon name="mdi-radioactive" size="12px" />
            <span>{{ sheet.radiation }}</span>
          </div>
          <q-btn v-if="canEdit" flat dense no-caps size="xs" icon="mdi-sleep-off" :label="st('shortRest')"
            color="amber-5" class="q-ml-auto" @click="shortRest">
            <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
          </q-btn>
        </div>

        <!-- Stats combat (clic = roll 2d6+mod) -->
        <div class="section-title" style="margin-top:8px">{{ st('stats') }}</div>
        <div class="combat-stats">
          <div
            v-for="key in STAT_KEYS" :key="key"
            class="combat-stat-row"
            :class="{ 'cursor-pointer': !!campaignId }"
            @click="campaignId ? rollStat(key) : undefined"
          >
            <q-icon :name="STAT_ICONS[key]" size="14px" class="combat-stat-icon" />
            <span class="combat-stat-name">{{ st(`statNames.${key}`) }}</span>
            <span class="combat-mod-badge" :class="{ negative: sheet[key] < 0 }">
              {{ modLabel(sheet[key]) }}
            </span>
            <span class="combat-pool-btn">
              {{ rollFormula(sheet[key]) }}
              <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="11px" />
            </span>
          </div>
        </div>

        <!-- Armes combat -->
        <template v-if="sheet.weapons.length > 0">
          <div class="section-title" style="margin-top:12px">{{ st('weapons') }}</div>
          <div class="combat-stats">
            <div
              v-for="w in sheet.weapons" :key="w.id"
              class="combat-stat-row"
              :class="{ 'cursor-pointer': !!campaignId }"
              @click="campaignId ? rollWeapon(w) : undefined"
            >
              <q-icon :name="weaponIcon(w.type)" size="14px" class="combat-stat-icon" />
              <span class="combat-stat-name">{{ w.name }}</span>
              <span v-if="w.ammoMax > 0" class="combat-ammo">{{ w.ammo }}/{{ w.ammoMax }}</span>
              <span class="combat-pool-btn">
                {{ w.damage }}
                <q-icon v-if="!!campaignId" name="mdi-sword" size="11px" />
              </span>
            </div>
          </div>
        </template>

      </template>

      <!-- ══ MODE NORMAL ══ -->
      <template v-else>

        <!-- Onglets navigation -->
        <q-tabs
          v-model="activeTab"
          dense align="justify"
          class="lc-tabs"
        >
          <q-tab name="statut"    icon="mdi-heart-pulse"     no-caps :label="st('tabs.statut')" />
          <q-tab name="combat"    icon="mdi-sword"           no-caps :label="st('tabs.combat')" />
          <q-tab name="equip"     icon="mdi-toolbox"         no-caps :label="st('tabs.equip')" />
          <q-tab name="evolution" icon="mdi-dna"             no-caps :label="st('tabs.evolution')" />
        </q-tabs>

        <q-tab-panels v-model="activeTab" animated keep-alive class="lc-panels">

          <!-- ──────────────── STATUT ──────────────── -->
          <q-tab-panel name="statut" class="lc-panel">

            <!-- PV -->
            <div class="section">
              <div class="resource-block">
                <div class="resource-header">
                  <q-icon name="mdi-heart" color="red-4" />
                  <span class="resource-name">{{ st('hpLong') }}</span>
                  <span class="resource-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
                </div>
                <q-linear-progress
                  :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
                  color="red-6" track-color="grey-9" rounded size="14px"
                />
                <div v-if="canEdit" class="resource-controls">
                  <q-btn flat round dense icon="mdi-minus" size="sm" color="red-4"   @click="adjustPv(-1)" />
                  <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustPv(+1)" />
                </div>
              </div>
            </div>

            <!-- Ressources survie -->
            <div class="section">
              <div class="section-title">{{ st('survival') }}</div>
              <div class="survival-grid">
                <!-- Eau -->
                <div class="survival-resource">
                  <div class="surv-header">
                    <q-icon name="mdi-water" color="blue-4" size="16px" />
                    <span class="surv-name">{{ st('water') }}</span>
                    <span class="surv-value">{{ sheet.eau }}/5</span>
                  </div>
                  <div class="surv-pips">
                    <div v-for="n in 5" :key="n" class="surv-pip" :class="{ filled: n <= sheet.eau, water: true }" />
                  </div>
                  <div v-if="canEdit" class="resource-controls">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="blue-4"
                      :disable="sheet.eau <= 0" @click="adjustResource('eau', -1)" />
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-4"
                      :disable="sheet.eau >= 5" @click="adjustResource('eau', +1)" />
                  </div>
                </div>
                <!-- Nourriture -->
                <div class="survival-resource">
                  <div class="surv-header">
                    <q-icon name="mdi-food-apple" color="green-4" size="16px" />
                    <span class="surv-name">{{ st('food') }}</span>
                    <span class="surv-value">{{ sheet.nourriture }}/5</span>
                  </div>
                  <div class="surv-pips">
                    <div v-for="n in 5" :key="n" class="surv-pip" :class="{ filled: n <= sheet.nourriture, food: true }" />
                  </div>
                  <div v-if="canEdit" class="resource-controls">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="green-4"
                      :disable="sheet.nourriture <= 0" @click="adjustResource('nourriture', -1)" />
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="green-4"
                      :disable="sheet.nourriture >= 5" @click="adjustResource('nourriture', +1)" />
                  </div>
                </div>
                <!-- Médecine -->
                <div class="survival-resource">
                  <div class="surv-header">
                    <q-icon name="mdi-medical-bag" color="teal-4" size="16px" />
                    <span class="surv-name">{{ st('medicine') }}</span>
                    <span class="surv-value">{{ sheet.medecine }}/3</span>
                  </div>
                  <div class="surv-pips">
                    <div v-for="n in 3" :key="n" class="surv-pip" :class="{ filled: n <= sheet.medecine, med: true }" />
                  </div>
                  <div v-if="canEdit" class="resource-controls">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="teal-4"
                      :disable="sheet.medecine <= 0" @click="adjustResource('medecine', -1)" />
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="teal-4"
                      :disable="sheet.medecine >= 3" @click="adjustResource('medecine', +1)" />
                    <q-btn flat dense no-caps size="xs" icon="mdi-needle" :label="st('useMedicine')"
                      color="teal-4" :disable="sheet.medecine <= 0" @click="useMedicine">
                      <q-tooltip>{{ st('useMedicineTip') }}</q-tooltip>
                    </q-btn>
                  </div>
                </div>
              </div>
            </div>

            <!-- Fatigue & Radiation -->
            <div class="section">
              <div class="section-title">{{ st('gauges') }}</div>
              <div class="gauge-block">
                <!-- Fatigue -->
                <div class="gauge-row">
                  <div class="gauge-header">
                    <q-icon name="mdi-sleep" color="orange-4" size="16px" />
                    <span class="gauge-name">{{ st('fatigue') }}</span>
                    <span class="gauge-value">{{ sheet.fatigue }}/10</span>
                    <q-badge v-if="fatigueThreshold(sheet.fatigue)" dense
                      :style="{ background: fatigueThreshold(sheet.fatigue)!.color + '33', color: fatigueThreshold(sheet.fatigue)!.color, border: `1px solid ${fatigueThreshold(sheet.fatigue)!.color}55` }"
                      class="gauge-badge">
                      {{ st(`fatigueLevel.${fatigueThreshold(sheet.fatigue)!.key}`) }}
                    </q-badge>
                  </div>
                  <q-linear-progress
                    :value="sheet.fatigue / 10"
                    :color="sheet.fatigue >= 6 ? 'deep-orange-6' : 'orange-6'"
                    track-color="grey-9" rounded size="12px"
                  />
                  <div v-if="canEdit" class="resource-controls">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="orange-4"
                      :disable="sheet.fatigue <= 0" @click="adjustFatigue(-1)" />
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="orange-4"
                      :disable="sheet.fatigue >= 10" @click="adjustFatigue(+1)" />
                  </div>
                </div>
                <!-- Radiation -->
                <div class="gauge-row" style="margin-top:10px">
                  <div class="gauge-header">
                    <q-icon name="mdi-radioactive" :style="{ color: radiationColor(sheet.radiation) }" size="16px" />
                    <span class="gauge-name">{{ st('radiation') }}</span>
                    <span class="gauge-value">{{ sheet.radiation }}/20</span>
                    <q-badge v-if="sheet.mutations.length > 0" dense color="lime-9" class="gauge-badge">
                      {{ st('mutationCount', { n: sheet.mutations.length }, sheet.mutations.length) }}
                    </q-badge>
                    <span class="gauge-next" v-if="sheet.radiation < 20">
                      {{ st('nextThreshold', { n: nextMutationThreshold(sheet.radiation) }) }}
                    </span>
                  </div>
                  <q-linear-progress
                    :value="sheet.radiation / 20"
                    :color="sheet.radiation >= 15 ? 'red-6' : sheet.radiation >= 10 ? 'deep-orange-6' : sheet.radiation >= 5 ? 'orange-6' : 'lime-6'"
                    track-color="grey-9" rounded size="12px"
                  />
                  <div v-if="canEdit" class="resource-controls">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="lime-5"
                      :disable="sheet.radiation <= 0" @click="adjustRadiation(-1)" />
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="lime-5"
                      :disable="sheet.radiation >= 20" @click="adjustRadiation(+1)" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Repos -->
            <div v-if="canEdit" class="section rest-section">
              <q-btn flat dense no-caps class="rest-btn" icon="mdi-sleep-off" :label="st('shortRest')"
                color="amber-4" @click="shortRest">
                <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
              </q-btn>
              <q-btn flat dense no-caps class="rest-btn" icon="mdi-weather-night" :label="st('longRest')"
                color="blue-3" @click="longRest">
                <q-tooltip>{{ st('longRestTip') }}</q-tooltip>
              </q-btn>
            </div>

          </q-tab-panel>

          <!-- ──────────────── COMBAT ──────────────── -->
          <q-tab-panel name="combat" class="lc-panel">

            <!-- Stats -->
            <div class="section">
              <div class="section-title">
                {{ st('stats') }}
                <template v-if="canEdit && inProgressionMode">
                  <q-badge color="deep-orange-9" class="pool-badge">
                    <q-icon name="mdi-arrow-up-bold" size="10px" /> {{ st('freeProgression') }}
                  </q-badge>
                  <div class="pool-edit-row">
                    <span class="pool-edit-label">{{ st('creationPool') }}</span>
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5" :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
                    <span class="pool-edit-val">{{ sheet.statPool }}</span>
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5" @click.stop="adjustPool(+1)" />
                  </div>
                </template>
                <template v-else-if="canEdit">
                  <q-badge :color="statPool.used > statPool.total ? 'negative' : 'grey-8'" class="pool-badge">
                    {{ st('pointsLeft', { n: statPool.total - statPool.used }) }}
                  </q-badge>
                  <div class="pool-edit-row">
                    <span class="pool-edit-label">{{ st('pool') }}</span>
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5" :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
                    <span class="pool-edit-val">{{ sheet.statPool }}</span>
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5" @click.stop="adjustPool(+1)" />
                  </div>
                </template>
                <q-badge v-else
                  :color="statPool.used > statPool.total ? 'negative' : 'green-9'"
                  class="pool-badge">{{ st('pointsLeft', { n: statPool.total - statPool.used }) }}</q-badge>
              </div>
              <div class="stats-grid">
                <div v-for="key in STAT_KEYS" :key="key" class="stat-row"
                  :class="{ 'cursor-pointer': !!campaignId }"
                  @click="campaignId ? rollStat(key) : undefined">
                  <q-icon :name="STAT_ICONS[key]" size="16px" class="stat-icon" />
                  <div class="stat-info">
                    <span class="stat-name">{{ st(`statNames.${key}`) }}</span>
                    <span class="stat-formula">{{ rollFormula(sheet[key]) }}</span>
                  </div>
                  <div class="stat-right">
                    <template v-if="canEdit">
                      <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                        :disable="!canDecrease(key)" @click.stop="adjustStat(key, -1)" />
                    </template>
                    <span class="stat-mod" :class="{
                      positive: sheet[key] > 0,
                      negative: sheet[key] < 0,
                      zero:     sheet[key] === 0,
                    }">{{ modLabel(sheet[key]) }}</span>
                    <template v-if="canEdit">
                      <q-btn flat round dense icon="mdi-plus" size="xs" color="deep-orange-4"
                        :disable="!canIncrease(key)" @click.stop="adjustStat(key, +1)" />
                    </template>
                  </div>
                </div>
              </div>

              <!-- Défense -->
              <div class="defense-row">
                <q-icon name="mdi-shield-half-full" color="blue-3" size="14px" />
                <span class="defense-label">{{ st('defense') }}</span>
                <span class="defense-value">{{ sheet.defense }}</span>
                <span class="defense-formula">{{ st('defenseFormula') }}</span>
              </div>
            </div>

            <!-- Armure -->
            <div v-if="canEdit || sheet.armorBonus > 0" class="section">
              <div class="section-title">{{ st('armor') }}</div>
              <div class="armor-row">
                <q-icon name="mdi-shield" color="blue-grey-4" size="16px" />
                <span class="armor-label">{{ st('armorBonus') }}</span>
                <template v-if="canEdit">
                  <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                    :disable="sheet.armorBonus <= 0" @click="adjustArmor(-1)" />
                  <span class="armor-val">+{{ sheet.armorBonus }}</span>
                  <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-grey-4"
                    :disable="sheet.armorBonus >= 5" @click="adjustArmor(+1)" />
                </template>
                <q-badge v-else color="blue-grey-8">+{{ sheet.armorBonus }}</q-badge>
              </div>
            </div>

            <!-- Armes -->
            <div class="section">
              <div class="section-title">{{ st('weapons') }}</div>
              <div v-for="w in sheet.weapons" :key="w.id" class="weapon-row"
                :class="{ 'cursor-pointer': !!campaignId }"
                @click="campaignId ? rollWeapon(w) : undefined">
                <q-icon :name="weaponIcon(w.type)" size="14px" class="weapon-icon" />
                <span class="weapon-name">{{ w.name }}</span>
                <template v-if="w.ammoMax > 0">
                  <div class="ammo-controls" @click.stop>
                    <q-btn v-if="canEdit" flat round dense icon="mdi-minus" size="xs" color="grey-6"
                      :disable="w.ammo <= 0" @click.stop="adjustAmmo(w.id, -1)" />
                    <span class="ammo-val">{{ w.ammo }}/{{ w.ammoMax }}</span>
                    <q-btn v-if="canEdit" flat round dense icon="mdi-plus" size="xs" color="grey-6"
                      :disable="w.ammo >= w.ammoMax" @click.stop="adjustAmmo(w.id, +1)" />
                  </div>
                </template>
                <span class="weapon-damage">
                  {{ w.damage }}
                  <q-icon v-if="!!campaignId" name="mdi-dice-d6" size="11px" />
                </span>
                <q-btn v-if="canEdit" flat round dense icon="mdi-close" size="xs" color="grey-6"
                  :aria-label="st('removeWeapon', { name: w.name })"
                  @click.stop="removeWeapon(w.id)" />
              </div>
              <div v-if="sheet.weapons.length === 0 && !canEdit" class="empty-text">{{ st('noWeapon') }}</div>

              <template v-if="canEdit">
                <q-btn flat dense no-caps size="sm" icon="mdi-plus" :label="st('addWeapon')"
                  color="grey-5" class="add-btn" @click="showWeaponForm = !showWeaponForm" />
                <div v-if="showWeaponForm" class="weapon-form">
                  <div class="preset-chips">
                    <q-chip v-for="p in WEAPON_PRESETS" :key="p.key"
                      dense clickable size="sm" color="grey-9" text-color="grey-4"
                      @click="applyPreset(p)">{{ st(`presets.${p.key}`) }}</q-chip>
                  </div>
                  <div class="weapon-form-row">
                    <q-input v-model="weaponDraft.name" dense outlined dark :placeholder="st('weaponName')" :aria-label="st('weaponName')" class="flex-1"
                      @keyup.enter="addWeapon" />
                    <q-select v-model="weaponDraft.type" :options="WEAPON_TYPE_OPTIONS"
                      emit-value map-options dense outlined dark :aria-label="st('weaponTypeLabel')" style="width:110px" />
                    <q-input v-model="weaponDraft.damage" dense outlined dark :placeholder="st('weaponDice')" :aria-label="st('weaponDice')" style="width:60px" />
                    <q-input v-model.number="weaponDraft.ammoMax" dense outlined dark type="number"
                      :placeholder="st('weaponAmmo')" :aria-label="st('weaponAmmo')" style="width:55px" />
                    <q-btn flat round dense icon="mdi-check" color="green-4" :aria-label="st('confirmWeapon')"
                      :disable="!weaponDraft.name.trim()" @click="addWeapon" />
                  </div>
                </div>
              </template>
            </div>

          </q-tab-panel>

          <!-- ──────────────── ÉQUIPEMENT ──────────────── -->
          <q-tab-panel name="equip" class="lc-panel">

            <!-- Charge max -->
            <div class="section">
              <div class="section-title">{{ st('carry') }}</div>
              <div class="charge-row">
                <q-icon name="mdi-weight-kilogram" color="blue-grey-4" size="16px" />
                <span class="charge-label">{{ st('chargeMax') }}</span>
                <span class="charge-val">{{ st('kg', { n: sheet.chargeMax }) }}</span>
                <span class="charge-formula">{{ st('chargeFormula') }}</span>
              </div>
            </div>

            <!-- Ingrédients -->
            <div class="section">
              <div class="section-title">{{ st('ingredientsTitle') }}</div>
              <div class="ingredients-grid">
                <div v-for="key in ING_KEYS" :key="key" class="ingredient-row">
                  <q-icon :name="INGREDIENT_ICONS[key]" size="14px" color="brown-3" />
                  <span class="ing-name">{{ st(`ingredients.${key}`) }}</span>
                  <template v-if="canEdit">
                    <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-6"
                      :disable="sheet.ingredients[key] <= 0" @click="adjustIngredient(key, -1)" />
                    <span class="ing-val">{{ sheet.ingredients[key] }}</span>
                    <q-btn flat round dense icon="mdi-plus" size="xs" color="brown-4"
                      @click="adjustIngredient(key, +1)" />
                  </template>
                  <q-badge v-else color="brown-9" class="ing-badge">{{ sheet.ingredients[key] }}</q-badge>
                </div>
              </div>
            </div>

          </q-tab-panel>

          <!-- ──────────────── ÉVOLUTION ──────────────── -->
          <q-tab-panel name="evolution" class="lc-panel">

            <!-- Mutations -->
            <div class="section">
              <div class="section-title">
                {{ st('mutations') }}
                <q-badge v-if="sheet.mutations.length > 0" color="lime-9" dense>
                  {{ st('thresholdsReached', { n: sheet.mutations.length }) }}
                </q-badge>
              </div>
              <div class="mutations-grid">
                <div
                  v-for="(def, key) in MUTATIONS" :key="key"
                  class="mutation-chip"
                  :class="{ active: sheet.mutations.includes(key as MutationKey), clickable: canEdit }"
                  :style="sheet.mutations.includes(key as MutationKey) ? {
                    background: def.color + '22',
                    borderColor: def.color + '88',
                    color: def.color,
                  } : {}"
                  @click="toggleMutation(key as MutationKey)"
                >
                  <q-icon :name="def.icon" size="14px" />
                  <span>{{ st(`mutationDefs.${key}.label`) }}</span>
                  <q-tooltip v-if="sheet.mutations.includes(key as MutationKey)">
                    <strong>{{ st(`mutationDefs.${key}.label`) }}</strong><br>
                    ✓ {{ st(`mutationDefs.${key}.bonus`) }}<br>
                    ✗ {{ st(`mutationDefs.${key}.malus`) }}
                  </q-tooltip>
                </div>
              </div>
            </div>

            <!-- Techniques -->
            <div class="section">
              <div class="section-title">
                {{ st('techniquesTitle') }}
                <q-badge v-if="sheet.techniques.length > 0" color="deep-orange-9" dense>
                  {{ st('techniquesAcquired', { n: sheet.techniques.length }, sheet.techniques.length) }}
                </q-badge>
              </div>
              <div class="techniques-list">
                <div
                  v-for="(def, key) in TECHNIQUES" :key="key"
                  class="technique-row"
                  :class="{ active: sheet.techniques.includes(key as TechniqueKey), clickable: canEdit }"
                  @click="toggleTechnique(key as TechniqueKey)"
                >
                  <q-icon :name="def.icon" size="16px" class="tech-icon" />
                  <div class="tech-info">
                    <span class="tech-name">{{ st(`techniqueDefs.${key}.label`) }}</span>
                    <span v-if="sheet.techniques.includes(key as TechniqueKey)" class="tech-desc">
                      {{ st(`techniqueDefs.${key}.desc`) }}
                    </span>
                  </div>
                  <q-icon v-if="sheet.techniques.includes(key as TechniqueKey)"
                    name="mdi-check-circle" size="14px" color="deep-orange-4" />
                </div>
              </div>
            </div>

            <!-- Notes -->
            <div class="section">
              <div class="section-title">{{ st('notes') }}</div>
              <q-input
                v-if="canEdit"
                v-model="notesDraft"
                type="textarea" dense outlined dark
                autogrow :placeholder="st('notesPlaceholder')" :aria-label="st('notes')"
                class="notes-input"
                @blur="commitNotes"
              />
              <div v-else-if="sheet.notes" class="notes-readonly">{{ sheet.notes }}</div>
              <div v-else class="empty-text">{{ st('noNotes') }}</div>
            </div>

          </q-tab-panel>

        </q-tab-panels>

      </template>

    </template>
  </div>
</template>

<style scoped lang="scss">
.lc-sheet {
  padding: 12px;
  color: var(--sh-ink);
  font-family: var(--sh-font);
}

.section { margin-bottom: 16px; }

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
  flex-wrap: wrap;
}

// ── Compact ──────────────────────────────────────────────────────────────────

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
  min-width: 36px;
  text-align: right;
}

// ── PV ───────────────────────────────────────────────────────────────────────

.resource-block { display: flex; flex-direction: column; gap: 4px; }

.resource-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.resource-name { flex: 1; font-weight: 500; }
.resource-value { font-weight: 600; font-size: 13px; color: var(--sh-ink); }

.resource-controls {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 2px;
}

// ── Survie ────────────────────────────────────────────────────────────────────

.survival-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.survival-resource {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.surv-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.surv-name { flex: 1; font-weight: 500; }
.surv-value { font-size: 12px; color: var(--sh-ink-muted); }

.surv-pips {
  display: flex;
  gap: 4px;
}

.surv-pip {
  flex: 1;
  height: 8px;
  border-radius: 3px;
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12);
  transition: background 0.15s;

  &.filled.water  { background: #1565c0; border-color: #42a5f5; }
  &.filled.food   { background: #2e7d32; border-color: #66bb6a; }
  &.filled.med    { background: #00695c; border-color: #4db6ac; }
}

// ── Jauges ────────────────────────────────────────────────────────────────────

.gauge-block { display: flex; flex-direction: column; }

.gauge-row { display: flex; flex-direction: column; gap: 4px; }

.gauge-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  flex-wrap: wrap;
}

.gauge-name { flex: 1; font-weight: 500; }
.gauge-value { font-size: 12px; color: var(--sh-ink-muted); }

.gauge-badge {
  font-size: 11px;
  border-radius: 8px;
  padding: 2px 6px;
}

.gauge-next {
  font-size: 11px;
  color: var(--sh-ink-faint);
  font-style: italic;
}

// ── Repos ────────────────────────────────────────────────────────────────────

.rest-section { display: flex; gap: 8px; }

.rest-btn {
  flex: 1;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 12px;
}

// ── Stats ─────────────────────────────────────────────────────────────────────

.pool-badge { font-family: var(--sh-font); font-size: 11px; }

.pool-edit-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.pool-edit-label { font-size: 11px; color: var(--sh-ink-faint); margin-right: 2px; }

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
  gap: 6px;
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  transition: background 0.15s;

  &:hover { background: rgba(255,87,34,0.1); }
}

.stat-icon { color: #ff7043; flex-shrink: 0; }

.stat-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.stat-name { font-size: 13px; font-weight: 600; }
.stat-formula { font-size: 11px; color: var(--sh-ink-faint); }

.stat-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.stat-mod {
  font-size: 18px;
  font-weight: 700;
  min-width: 30px;
  text-align: center;

  &.positive { color: #ef9a9a; }
  &.negative { color: #78909c; }
  &.zero     { color: var(--sh-ink-faint); }
}

.defense-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgba(33, 150, 243, 0.06);
  font-size: 12px;
}

.defense-label { flex: 1; color: #90caf9; font-weight: 500; }
.defense-value { font-size: 16px; font-weight: 700; color: #90caf9; }
.defense-formula { font-size: 11px; color: var(--sh-ink-faint); }

// ── Armure ────────────────────────────────────────────────────────────────────

.armor-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
}

.armor-label { flex: 1; font-size: 13px; color: var(--sh-ink-muted); }

.armor-val {
  font-size: 15px;
  font-weight: 700;
  color: #90caf9;
  min-width: 20px;
  text-align: center;
}

// ── Armes ─────────────────────────────────────────────────────────────────────

.weapon-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  margin-bottom: 4px;
  transition: background 0.15s;

  &:hover { background: rgba(239,83,80,0.1); }
}

.weapon-icon { color: #ef9a9a; flex-shrink: 0; }

.weapon-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ammo-controls {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.ammo-val {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 28px;
  text-align: center;
}

.weapon-damage {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: #ef9a9a;
  background: rgba(239, 83, 80, 0.12);
  border: 1px solid rgba(239, 83, 80, 0.25);
  border-radius: 10px;
  padding: 1px 7px;
  flex-shrink: 0;
}

.add-btn { margin-top: 4px; }

.weapon-form {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.weapon-form-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  flex-wrap: wrap;
}

// ── Charge max ────────────────────────────────────────────────────────────────

.charge-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 13px;
}

.charge-label { flex: 1; color: var(--sh-ink-muted); }
.charge-val   { font-weight: 700; color: #90caf9; }
.charge-formula { font-size: 11px; color: var(--sh-ink-faint); }

// ── Ingrédients ───────────────────────────────────────────────────────────────

.ingredients-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ingredient-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
}

.ing-name { flex: 1; font-size: 12px; color: var(--sh-ink-muted); }
.ing-val  { font-size: 14px; font-weight: 700; color: #a1887f; min-width: 20px; text-align: center; }
.ing-badge { font-size: 11px; }

// ── Mutations ────────────────────────────────────────────────────────────────

.mutations-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mutation-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  background: var(--sh-surface);
  font-size: 11px;
  font-weight: 500;
  color: var(--sh-ink-faint);
  transition: all 0.2s;

  &.active { font-weight: 600; }
  &.clickable { cursor: pointer; &:hover { background: rgba(255,255,255,0.08); } }
}

// ── Techniques ───────────────────────────────────────────────────────────────

.techniques-list { display: flex; flex-direction: column; gap: 4px; }

.technique-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid transparent;
  transition: all 0.15s;

  &.active {
    background: rgba(255, 87, 34, 0.08);
    border-color: rgba(255, 87, 34, 0.2);
  }

  &.clickable { cursor: pointer; &:hover { background: rgba(255,87,34,0.06); } }
}

.tech-icon { color: #ff7043; margin-top: 1px; flex-shrink: 0; }

.tech-info { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.tech-name { font-size: 12px; font-weight: 600; }
.tech-desc { font-size: 11px; color: var(--sh-ink-muted); }

// ── Notes ────────────────────────────────────────────────────────────────────

.notes-input { font-size: 12px; }

.notes-readonly {
  font-size: 12px;
  color: var(--sh-ink-muted);
  white-space: pre-wrap;
  padding: 8px;
  border-radius: 6px;
  background: var(--sh-surface);
}

.empty-text { font-size: 12px; color: var(--sh-ink-faint); font-style: italic; padding: 4px 8px; }

// ── Tabs ─────────────────────────────────────────────────────────────────────

.lc-tabs {
  background: var(--sh-surface);
  border-bottom: 1px solid var(--sh-line);
  border-radius: 6px 6px 0 0;
  margin: -12px -12px 0 -12px;
  color: var(--sh-ink-muted);

  :deep(.q-tab__label) { font-size: 12px; }
  :deep(.q-tab) { min-height: 40px; padding: 0 8px; }
  :deep(.q-tab--active) { color: var(--sh-accent); }
  :deep(.q-tab__indicator) { background: var(--sh-accent); }
}

.lc-panels {
  background: transparent;
  margin: 0 -12px -12px -12px;
}

.lc-panel {
  padding: 12px;
}

// ── Combat ───────────────────────────────────────────────────────────────────

.combat-resources { display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px; }

.combat-resource-block { display: flex; flex-direction: column; gap: 4px; }

.combat-res-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.combat-res-name { flex: 1; font-size: 13px; font-weight: 600; }
.combat-res-value { font-size: 16px; font-weight: 700; }

.combat-res-controls { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

.combat-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--sh-surface);
  border: 1px solid rgba(255,255,255,0.06);
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.combat-res-mini {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 700;
  color: var(--sh-ink-muted);
}

.combat-stats { display: flex; flex-direction: column; gap: 4px; }

.combat-stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  transition: background 0.15s;

  &:hover { background: rgba(255,87,34,0.12); }
}

.combat-stat-icon { color: #ff7043; flex-shrink: 0; }
.combat-stat-name { flex: 1; font-size: 13px; font-weight: 600; }

.combat-mod-badge {
  font-size: 14px;
  font-weight: 700;
  min-width: 26px;
  text-align: center;
  color: #ef9a9a;

  &.negative { color: #78909c; }
}

.combat-ammo {
  font-size: 11px;
  color: var(--sh-ink-muted);
  flex-shrink: 0;
}

.combat-pool-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: #ffab91;
  background: rgba(255,87,34,0.15);
  border: 1px solid rgba(255,87,34,0.30);
  border-radius: 12px;
  padding: 2px 8px;
  flex-shrink: 0;
  transition: background 0.15s;

  .combat-stat-row:hover & {
    background: rgba(255,87,34,0.28);
    color: #ffccbc;
  }
}
</style>
