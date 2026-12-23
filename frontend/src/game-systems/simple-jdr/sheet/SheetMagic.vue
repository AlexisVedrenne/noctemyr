<script setup lang="ts">
import { SPELLS, type SpellKey, type SpellTier } from '../types'
import { injectSheet } from './sheetContext'
import { useSpellCasting } from './useSpellCasting'

/** One spell per tier (mage): choose, cast. */
const { st, sheet, canEdit, campaignId, patch, pickerTier } = injectSheet()
const { casting, castSpell } = useSpellCasting()

const TIERS = [1, 2, 3] as const

const SPELL_ICONS: Record<SpellKey, string> = {
  projectile_magique: 'mdi-lightning-bolt', givre: 'mdi-snowflake', eclair: 'mdi-weather-lightning',
  soin: 'mdi-heart-plus', bouclier: 'mdi-shield-star', lien_mystique: 'mdi-link-variant',
  explosion: 'mdi-fire', tempete: 'mdi-weather-tornado', resurrection: 'mdi-shimmer',
}

const SPELL_LIST = Object.entries(SPELLS).map(([key, val]) => ({ key: key as SpellKey, ...val }))
function spellsByTier(tier: SpellTier) { return SPELL_LIST.filter(s => s.tier === tier) }
function chosenSpellForTier(tier: SpellTier): SpellKey | undefined { return sheet.value.spells.find(k => SPELLS[k]?.tier === tier) }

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
</script>

<template>
  <div class="section-label">{{ st('section.magic') }}</div>
  <div class="q-mb-sm">
    <div v-for="tier in TIERS" :key="tier" class="q-mb-xs">
      <!-- Filled slot -->
      <template v-if="chosenSpellForTier(tier)">
        <div class="ability-slot" :class="`filled-spell tier-${tier}`">
          <div class="slot-header">
            <q-icon :name="SPELL_ICONS[chosenSpellForTier(tier)!]" size="13px" class="icon-spell" />
            <span class="slot-name">{{ st(`spells.${chosenSpellForTier(tier)}.label`) }}</span>
            <span class="mana-cost-row">
              <span v-for="i in SPELLS[chosenSpellForTier(tier)!].cost" :key="i" class="mana-orb" />
            </span>
            <q-btn v-if="canEdit" flat round dense size="xs" icon="cached" class="reset-btn" :aria-label="st('changeSpell')" @click="resetSpellTier(tier)" />
          </div>
          <div class="slot-desc">{{ st(`spells.${chosenSpellForTier(tier)}.effect`) }}</div>
          <q-btn
            v-if="campaignId"
            unelevated dense no-caps size="xs"
            class="cast-btn full-width q-mt-xs"
            :label="st('cast', { cost: SPELLS[chosenSpellForTier(tier)!].cost })"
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
          <span class="text-caption text-grey-7">{{ st(`tier.${tier}`) }}</span>
          <q-icon :name="pickerTier === tier ? 'expand_less' : 'expand_more'" size="14px" class="text-grey-8 q-ml-auto" />
        </div>
      </template>

      <!-- Picker -->
      <div v-if="canEdit && pickerTier === tier" class="picker-panel q-mt-xs">
        <div v-for="spell in spellsByTier(tier)" :key="spell.key" class="picker-option" @click="selectSpell(spell.key)">
          <q-icon :name="SPELL_ICONS[spell.key]" size="12px" class="icon-spell" />
          <span class="picker-name">{{ st(`spells.${spell.key}.label`) }}</span>
          <span class="picker-desc">{{ st(`spells.${spell.key}.effect`) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.filled-spell { background: rgba(60,20,120,0.15); }
.tier-1 { border-color: rgba(139,92,246,0.2); }
.tier-2 { border-color: rgba(139,92,246,0.38); }
.tier-3 { border-color: rgba(139,92,246,0.58); box-shadow: 0 0 10px rgba(139,92,246,0.1); }
.icon-spell { color: #a78bfa; flex-shrink: 0; }
.mana-cost-row { display: flex; gap: 2px; align-items: center; flex-shrink: 0; }
.mana-orb { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: #8b5cf6; box-shadow: 0 0 4px rgba(139,92,246,0.7); flex-shrink: 0; }
.cast-btn {
  background: rgba(91,33,182,0.45) !important; color: #ddd6fe !important;
  font-size: 0.75rem !important; letter-spacing: 0.03em;
  border: 1px solid rgba(139,92,246,0.3) !important; transition: background 0.15s !important;
}
.cast-btn:hover:not(:disabled) { background: rgba(109,40,217,0.65) !important; }
.cast-btn:disabled { opacity: 0.35 !important; }
</style>
