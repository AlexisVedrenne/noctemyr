<script setup lang="ts">
import { ABILITIES } from '../data'
import { POINT_BUDGET } from '../progression'
import { modOf, signed } from '../rules'
import { injectWizard } from './wizardContext'

/** Step 3: ability scores and the increases of the background. */
const {
  st, d, rolling, setMethod, poolOptions, suggest, pointsSpent, stepPoint, rollScores, baseScores, bgAbilities, finalScores, setPlus, abilityName,
} = injectWizard()
</script>

<template>
  <q-btn-toggle :model-value="d.method" no-caps unelevated toggle-color="primary" class="p5w-method"
    :options="(['standard', 'pointBuy', 'random'] as const).map((m) => ({ value: m, label: st(`wiz.method.${m}`) }))" @update:model-value="setMethod($event)" />
  <p class="p5w-info">{{ st(`wiz.methodHint.${d.method}`) }}</p>
  <div class="p5w-row">
    <q-btn v-if="d.method === 'random'" unelevated no-caps class="seuil-dialog-ok" icon="mdi-dice-multiple" :loading="rolling" :label="d.pool.length ? st('wiz.rollAgain') : st('wiz.rollAll')" @click="rollScores" />
    <q-btn v-if="d.method !== 'pointBuy' && d.pool.length" flat no-caps icon="mdi-auto-fix" :label="st('wiz.suggested')" @click="suggest" />
    <b v-if="d.method === 'pointBuy'" class="p5w-points">{{ st('wiz.pointsLeft', { n: POINT_BUDGET - pointsSpent }) }}</b>
  </div>
  <table class="p5w-scores">
    <thead><tr><th /><th>{{ st('score') }}</th><th>{{ st('wiz.adjust') }}</th><th>{{ st('wiz.final') }}</th></tr></thead>
    <tbody>
      <tr v-for="a in ABILITIES" :key="a">
        <th>{{ abilityName(a) }}</th>
        <td>
          <template v-if="d.method === 'pointBuy'">
            <q-btn flat round dense size="sm" icon="remove" :aria-label="`${abilityName(a)} −1`" :disable="d.points[a] <= 8" @click="stepPoint(a, -1)" />
            <b class="p5w-num">{{ d.points[a] }}</b>
            <q-btn flat round dense size="sm" icon="add" :aria-label="`${abilityName(a)} +1`" :disable="d.points[a] >= 15" @click="stepPoint(a, 1)" />
          </template>
          <q-select v-else v-model="d.assign[a]" :options="poolOptions(a)" emit-value map-options option-disable="disable" dense outlined dark clearable :disable="!d.pool.length" class="p5w-pick" />
        </td>
        <td>
          <template v-if="bgAbilities.includes(a)">
            <template v-if="d.bonusMode === 'two'">
              <button type="button" class="p5w-chip p5w-plus" :class="{ on: d.plus2 === a }" :aria-pressed="d.plus2 === a" @click="setPlus('plus2', a)">+2</button>
              <button type="button" class="p5w-chip p5w-plus" :class="{ on: d.plus1 === a }" :aria-pressed="d.plus1 === a" @click="setPlus('plus1', a)">+1</button>
            </template>
            <b v-else>+1</b>
          </template>
        </td>
        <td><b class="p5w-num">{{ baseScores[a] == null ? st('wiz.unassigned') : finalScores[a] }}</b><small v-if="baseScores[a] != null"> ({{ signed(modOf(finalScores[a])) }})</small></td>
      </tr>
    </tbody>
  </table>
  <q-btn-toggle v-model="d.bonusMode" no-caps unelevated dense toggle-color="primary" :options="[{ value: 'two', label: st('wiz.adjustMode.two') }, { value: 'three', label: st('wiz.adjustMode.three') }]" />
  <p class="p5w-info">{{ st('wiz.max20') }}</p>
</template>

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-plus { padding: 3px 10px; margin-right: 4px; font-weight: 700; }
.p5w-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 6px 0; }
.p5w-method { margin-bottom: 2px; }
.p5w-points { color: var(--sd-gold, #d8a93b); }
.p5w-scores { border-collapse: collapse; margin: 8px 0; width: 100%; max-width: 560px; }
.p5w-scores th, .p5w-scores td { padding: 4px 8px; text-align: left; border-bottom: 1px solid var(--sd-line-soft, rgba(255, 255, 255, 0.06)); font-size: 0.85rem; }
.p5w-scores thead th { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--sd-ink-muted, #aeb9d3); }
.p5w-pick { width: 110px; }
</style>
