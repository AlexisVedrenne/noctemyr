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
          <div class="text-caption text-grey-5">{{ stat.label }}</div>
          <div class="text-h5 text-accent">{{ formatStat(sheet[stat.key]) }}</div>
          <q-tooltip v-if="campaignId">Lancer {{ rollCheck(sheet, stat.key) }}</q-tooltip>
          <q-btn
            v-if="canEdit"
            flat round dense size="xs"
            class="stat-edit-btn"
            icon="edit"
            @click.stop="editStat(stat.key)"
          />
        </q-card>
      </div>
    </div>

    <!-- Ressources -->
    <div class="text-subtitle2 text-grey-4 q-mb-xs">Ressources</div>
    <div class="q-mb-md">
      <!-- PV -->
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
          <q-btn flat round dense size="xs" icon="remove" @click="adjustPv(-1)" :disable="sheet.pvCurrent <= 0" />
          <q-btn flat round dense size="xs" icon="add" @click="adjustPv(+1)" :disable="sheet.pvCurrent >= sheet.pvMax" />
        </template>
      </div>
      <!-- Mana -->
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
          <q-btn flat round dense size="xs" icon="remove" @click="adjustMana(-1)" :disable="sheet.manaCurrent <= 0" />
          <q-btn flat round dense size="xs" icon="add" @click="adjustMana(+1)" :disable="sheet.manaCurrent >= sheet.manaMax" />
        </template>
      </div>
    </div>

    <!-- Défense & Équipement -->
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
    <div v-if="campaignId" class="q-mb-md">
      <div class="text-subtitle2 text-grey-4 q-mb-xs">Combat</div>
      <div class="row q-col-gutter-xs">
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="amber-9" class="full-width"
            icon="bolt" label="Initiative"
            @click="sendRoll(rollInitiative(sheet), 'Initiative')"
          />
        </div>
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="red-9" class="full-width"
            icon="close_fullscreen" label="Attaque mêlée"
            @click="sendRoll(rollAttackMelee(sheet), 'Attaque mêlée')"
          />
        </div>
        <div class="col-6">
          <q-btn
            unelevated dense no-caps size="sm" color="red-7" class="full-width"
            icon="arrow_outward" label="Attaque distance"
            @click="sendRoll(rollAttackRange(sheet), 'Attaque distance')"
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

    <!-- État combat -->
    <div class="q-mb-sm">
      <div class="text-subtitle2 text-grey-4 q-mb-xs">État</div>
      <div class="row items-center q-gutter-sm">
        <q-toggle
          v-if="canEdit"
          :model-value="sheet.isUnconscious"
          label="Inconscient"
          color="negative"
          dense
          @update:model-value="patchField('isUnconscious', $event)"
        />
        <q-chip v-else-if="sheet.isUnconscious" color="negative" icon="warning" dense>Inconscient</q-chip>
        <template v-if="sheet.isUnconscious">
          <q-btn
            v-if="campaignId"
            flat dense no-caps size="sm" color="grey-5"
            icon="casino" label="Jet de mort"
            @click="sendRoll(rollDeathSave(), 'Jet de mort')"
          />
          <div class="row items-center q-gutter-xs q-ml-sm">
            <q-icon v-for="i in 3" :key="'s'+i"
              :name="i <= sheet.deathSaveSuccesses ? 'check_circle' : 'radio_button_unchecked'"
              color="positive" size="sm"
              :class="canEdit ? 'cursor-pointer' : ''"
              @click="canEdit ? patchField('deathSaveSuccesses', i <= sheet.deathSaveSuccesses ? i - 1 : i) : undefined"
            />
            <q-icon v-for="i in 3" :key="'f'+i"
              :name="i <= sheet.deathSaveFailures ? 'cancel' : 'radio_button_unchecked'"
              color="negative" size="sm" class="q-ml-xs"
              :class="canEdit ? 'cursor-pointer' : ''"
              @click="canEdit ? patchField('deathSaveFailures', i <= sheet.deathSaveFailures ? i - 1 : i) : undefined"
            />
          </div>
        </template>
      </div>
    </div>

    <!-- Stat edit dialog -->
    <q-dialog v-model="statEditOpen">
      <q-card style="min-width: 260px; background: #1e1e2e;">
        <q-card-section>
          <div class="text-subtitle1 text-accent">Modifier {{ editingStatLabel }}</div>
        </q-card-section>
        <q-card-section>
          <q-input
            v-model.number="editingStatValue"
            type="number" min="-5" max="5"
            outlined dense color="accent"
            label="Valeur (-5 à +5)"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Annuler" @click="statEditOpen = false" />
          <q-btn flat no-caps color="accent" label="Enregistrer" @click="submitStatEdit" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { api } from 'src/boot/axios'
import { ChatStore } from 'src/stores/chat'
import {
  parseSheet, WEAPONS, ARMORS, TALENTS, SPELLS, STAT_LABELS,
  type SimpleJdrSheet, type StatKey, type SpellKey
} from './types'
import {
  rollCheck, rollInitiative,
  rollAttackMelee, rollAttackRange,
  rollDamageMelee, rollDamageRange,
  rollSpell, rollDeathSave
} from './diceFormulas'

const props = defineProps<{
  characterId: string
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId?: string | null
  authorId?: string | null
}>()

const emit = defineEmits<{
  (e: 'updated', sheetData: string): void
}>()

const chatStore = ChatStore()
const sheet = ref<SimpleJdrSheet>(parseSheet(props.sheetData))

watch(() => props.sheetData, (val) => {
  sheet.value = parseSheet(val)
})

async function sendRoll(formula: string, label: string) {
  if (!props.campaignId) return
  await chatStore.sendMessage(`/r ${formula} [${label}]`, props.campaignId, props.authorId)
}

async function rollStat(stat: StatKey) {
  await sendRoll(rollCheck(sheet.value, stat), STAT_LABELS[stat])
}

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

// Computed models for selects
const weaponModel = computed({
  get: () => sheet.value.weapon,
  set: () => {},
})
const armorModel = computed({
  get: () => sheet.value.armor,
  set: () => {},
})
const talentModel = computed({
  get: () => sheet.value.talent,
  set: () => {},
})
const magicModel = computed({
  get: () => sheet.value.magicEnabled,
  set: () => {},
})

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

// Stat editing
const statEditOpen = ref(false)
const editingStat = ref<StatKey>('force')
const editingStatValue = ref(0)
const editingStatLabel = computed(() => STATS.find((s) => s.key === editingStat.value)?.label ?? '')

function editStat(key: StatKey) {
  editingStat.value = key
  editingStatValue.value = sheet.value[key]
  statEditOpen.value = true
}

async function submitStatEdit() {
  statEditOpen.value = false
  await patch({ [editingStat.value]: editingStatValue.value })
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
  background: rgba(255,255,255,0.04);
  border-color: rgba(139,92,246,0.2);
  border-radius: 8px;
  position: relative;
}
.stat-edit-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  opacity: 0.5;
}
.stat-edit-btn:hover {
  opacity: 1;
}
</style>
