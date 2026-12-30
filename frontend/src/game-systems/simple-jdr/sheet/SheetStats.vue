<script setup lang="ts">
import { computed } from 'vue'
import { t as tr } from 'src/plugin/i18n'
import { rollCheck } from '../diceFormulas'
import { STAT_KEYS, type StatKey } from '../types'
import { injectSheet } from './sheetContext'

/** The four stats (click = roll), bought with points. */
const { st, sheet, canEdit, campaignId, patch, patchField, sendRoll } = injectSheet()

const STAT_MAX_PER = 3
const statPool = computed(() => sheet.value.statPool ?? 6)

const STATS = computed(() => STAT_KEYS.map((key) => ({ key, label: st(`stats.${key}`) })))

const statPointsUsed = computed(() =>
  sheet.value.force + sheet.value.agilite + sheet.value.esprit + sheet.value.social
)
const statPointsRemaining = computed(() => statPool.value - statPointsUsed.value)

function statValueClass(n: number) { return n > 0 ? 'stat-positive' : n < 0 ? 'stat-negative' : 'stat-neutral' }
function formatStat(n: number) { return n >= 0 ? `+${n}` : `${n}` }

async function adjustStat(key: StatKey, delta: number) {
  if (!canEdit.value) return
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
async function rollStat(stat: StatKey) { await sendRoll(rollCheck(sheet.value, stat), st(`stats.${stat}`)) }
</script>

<template>
  <div class="section-label">{{ st('section.stats') }}</div>
  <div v-if="canEdit" class="points-row q-mb-xs">
    <span class="points-label">{{ st('points') }}</span>
    <div class="points-track">
      <div class="points-fill" :style="{ width: `${Math.min(100, (statPointsUsed / statPool) * 100)}%`, opacity: statPointsRemaining === 0 ? 1 : 0.7 }" />
    </div>
    <span class="points-counter" :class="{ 'points-done': statPointsRemaining === 0 }">
      {{ statPointsRemaining }}/{{ statPool }}
      <q-popup-edit :model-value="statPool" @save="(v: unknown) => patchField('statPool', Math.max(statPointsUsed, Number(v)))" v-slot="scope">
        <q-input v-model.number="scope.value" type="number" min="1" max="12" dense autofocus outlined dark color="primary" :label="st('pool')" @keyup.enter="scope.set">
          <template #append><q-btn flat round dense icon="check" size="xs" color="primary" @click="scope.set" /></template>
        </q-input>
      </q-popup-edit>
    </span>
  </div>
  <div class="row q-col-gutter-xs q-mb-sm">
    <div v-for="stat in STATS" :key="stat.key" class="col-6">
      <div class="stat-card" :data-shortcut="`stat.${stat.key}`" :class="{ 'cursor-pointer': !!campaignId }" @click="campaignId ? rollStat(stat.key) : undefined">
        <div class="stat-label">{{ stat.label }}</div>
        <div class="stat-value" :class="statValueClass(sheet[stat.key])">{{ formatStat(sheet[stat.key]) }}</div>
        <q-icon v-if="campaignId" name="mdi-dice-d20" size="xs" class="dice-hint" />
        <q-tooltip v-if="campaignId">{{ st('rollTip', { formula: rollCheck(sheet, stat.key) }) }}</q-tooltip>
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
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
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
.stat-neutral { color: var(--sh-ink); }
.stat-negative { color: #fca5a5; text-shadow: 0 0 12px rgba(252,165,165,0.4); }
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
</style>
