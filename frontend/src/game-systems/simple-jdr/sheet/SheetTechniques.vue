<script setup lang="ts">
import { ref } from 'vue'
import { vfxBus } from 'src/game-systems/vfxBus'
import { TECHNIQUES, type TechniqueKey } from '../types'
import { techniqueVFX } from '../vfx'
import { evalFormula } from './dice'
import { injectSheet } from './sheetContext'

/** Three slots of techniques (every talent but the mage): choose, use. */
const { st, sheet, canEdit, campaignId, characterId, patch, say, sendRoll, charPos, pickerTechSlot } = injectSheet()
const usingTechnique = ref<TechniqueKey | null>(null)

const TECHNIQUE_LIST = Object.entries(TECHNIQUES).map(([key, val]) => ({ key: key as TechniqueKey, ...val }))
function availableForTechSlot(slot: number) {
  const others = sheet.value.techniques.filter((k, i) => i !== slot && k !== null)
  return TECHNIQUE_LIST.filter(t => !others.includes(t.key))
}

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

async function useTechnique(key: TechniqueKey) {
  if (!campaignId.value) return
  const cost = TECHNIQUES[key].cost
  if (sheet.value.manaCurrent < cost) return
  usingTechnique.value = key
  try {
    await patch({ manaCurrent: sheet.value.manaCurrent - cost })
    const techPos = charPos(characterId.value)
    if (techPos) techniqueVFX(key, techPos.x, techPos.y).forEach(f => vfxBus.emit(f))
    switch (key) {
      case 'frappe_puissante': await sendRoll('1d4', st('techniques.frappe_puissante.chat')); break
      case 'parade':
      case 'cri_de_guerre':
      case 'tir_precis':
      case 'esquive':
      case 'riposte':
      case 'intimidation':     await say(st(`techniques.${key}.chat`)); break
      case 'premiers_secours': {
        const { total: heal, detail } = evalFormula('1d4')
        const newHp = Math.min(sheet.value.pvMax, sheet.value.pvCurrent + heal)
        await patch({ pvCurrent: newHp })
        await say(st('chat.healSelf', { label: st('techniques.premiers_secours.chat'), detail, heal, hp: newHp, max: sheet.value.pvMax }))
        break
      }
    }
  } finally { usingTechnique.value = null }
}
</script>

<template>
  <div class="section-label">{{ st('section.techniques', { n: sheet.techniques.filter(Boolean).length }) }}</div>
  <div class="q-mb-sm">
    <div v-for="slot in [0, 1, 2]" :key="slot" class="q-mb-xs">
      <!-- Filled slot -->
      <template v-if="sheet.techniques[slot]">
        <div class="ability-slot filled-tech">
          <div class="slot-header">
            <q-icon :name="TECHNIQUES[sheet.techniques[slot]!].icon" size="13px" class="icon-tech" />
            <span class="slot-name">{{ st(`techniques.${sheet.techniques[slot]}.label`) }}</span>
            <span class="tech-cost-row">
              <span v-for="i in TECHNIQUES[sheet.techniques[slot]!].cost" :key="i" class="tech-cost-pip" />
            </span>
            <q-btn v-if="canEdit" flat round dense size="xs" icon="cached" class="reset-btn" :aria-label="st('changeTechnique')" @click="resetTechSlot(slot)" />
          </div>
          <div class="slot-desc">{{ st(`techniques.${sheet.techniques[slot]}.desc`) }}</div>
          <q-btn
            v-if="campaignId"
            unelevated dense no-caps size="xs"
            class="use-btn full-width q-mt-xs"
            :label="st('use', { cost: TECHNIQUES[sheet.techniques[slot]!].cost })"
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
          <span class="text-caption text-grey-7">{{ st('chooseTechnique') }}</span>
          <q-icon :name="pickerTechSlot === slot ? 'expand_less' : 'expand_more'" size="14px" class="text-grey-8 q-ml-auto" />
        </div>
      </template>

      <!-- Picker -->
      <div v-if="canEdit && pickerTechSlot === slot" class="picker-panel q-mt-xs">
        <div v-for="tech in availableForTechSlot(slot)" :key="tech.key" class="picker-option" @click="pickTechnique(slot, tech.key)">
          <q-icon :name="tech.icon" size="12px" class="icon-tech" />
          <span class="picker-name">{{ st(`techniques.${tech.key}.label`) }}</span>
          <span class="picker-desc">{{ st(`techniques.${tech.key}.desc`) }}</span>
          <span class="picker-cost">{{ tech.cost }}⚡</span>
        </div>
        <div v-if="availableForTechSlot(slot).length === 0" class="text-caption text-grey-7 q-pa-xs">{{ st('allTechniquesTaken') }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.filled-tech {
  background: rgba(180,130,20,0.1);
  border-color: rgba(201,162,39,0.3);
}
.icon-tech { color: #fbbf24; flex-shrink: 0; }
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
</style>
