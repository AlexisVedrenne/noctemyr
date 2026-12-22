<template>
  <div class="section-block gss">
    <div class="section-block-header">
      <div class="section-block-title">{{ t('campaignSettings.generic.title') }}</div>
      <div class="section-block-hint">{{ t('campaignSettings.generic.hint') }}</div>
    </div>
    <div class="section-block-body">
      <!-- Dice -->
      <div class="form-section">
        <div class="field-label">{{ t('campaignSettings.generic.rolls') }}</div>
        <q-btn-toggle
          v-model="draft.rollMode"
          no-caps unelevated spread
          toggle-color="primary" toggle-text-color="dark" color="transparent" text-color="grey-4"
          class="gss-toggle"
          :options="[
            { value: 'add', label: t('campaignSettings.generic.modeAdd') },
            { value: 'under', label: t('campaignSettings.generic.modeUnder') },
          ]"
          @update:model-value="onMode"
        />
        <div class="gss-row">
          <q-input
            v-if="draft.rollMode === 'add'"
            v-model.number="draft.dieCount" type="number" :min="1" :max="10"
            outlined dense dark color="primary" class="gss-num" :label="t('campaignSettings.generic.dieCount')"
          />
          <q-select
            v-model="draft.dieSides" :options="(draft.rollMode === 'add' ? ADD_DICE : UNDER_DICE).map((d) => ({ value: d, label: `d${d}` }))"
            emit-value map-options outlined dense dark color="primary" class="gss-die" :label="t('campaignSettings.generic.die')"
          />
          <span class="gss-example">{{ example }}</span>
        </div>
      </div>

      <!-- Groups of stats -->
      <div class="form-section">
        <div class="field-label">{{ t('campaignSettings.generic.groups') }}</div>
        <div class="field-hint">{{ t('campaignSettings.generic.groupsHint') }}</div>
        <div v-for="(group, gi) in draft.groups" :key="group.id" class="gss-group">
          <div class="gss-row">
            <q-input v-model="group.name" outlined dense dark color="primary" class="gss-grow" :data-row="group.id" :maxlength="LIMITS.name" :label="t('campaignSettings.generic.groupName')" />
            <q-btn flat round dense icon="mdi-arrow-up" :disable="gi === 0" :aria-label="t('campaignSettings.generic.moveUp', { name: group.name })" @click="move(draft.groups, gi, -1)" />
            <q-btn flat round dense icon="mdi-arrow-down" :disable="gi === draft.groups.length - 1" :aria-label="t('campaignSettings.generic.moveDown', { name: group.name })" @click="move(draft.groups, gi, 1)" />
            <q-btn flat round dense icon="mdi-delete-outline" :aria-label="t('campaignSettings.generic.removeGroup', { name: group.name })" @click="draft.groups.splice(gi, 1)" />
          </div>
          <div v-for="(stat, si) in group.stats" :key="stat.id" class="gss-row gss-stat">
            <q-input v-model="stat.name" outlined dense dark color="primary" class="gss-grow" :data-row="stat.id" :maxlength="LIMITS.name" :label="t('campaignSettings.generic.statName')" />
            <q-input v-model.number="stat.default" type="number" outlined dense dark color="primary" class="gss-num" :label="t('campaignSettings.generic.statDefault')" />
            <q-btn flat round dense icon="mdi-arrow-up" :disable="si === 0" :aria-label="t('campaignSettings.generic.moveUp', { name: stat.name })" @click="move(group.stats, si, -1)" />
            <q-btn flat round dense icon="mdi-arrow-down" :disable="si === group.stats.length - 1" :aria-label="t('campaignSettings.generic.moveDown', { name: stat.name })" @click="move(group.stats, si, 1)" />
            <q-btn flat round dense icon="mdi-close" :aria-label="t('campaignSettings.generic.removeStat', { name: stat.name })" @click="group.stats.splice(si, 1)" />
          </div>
          <q-btn
            flat dense no-caps icon="add" class="gss-add" :label="t('campaignSettings.generic.addStat')"
            :disable="statCount >= LIMITS.stats"
            @click="addRow(group.stats, { id: newId('s'), name: '', default: 0 })"
          />
        </div>
        <q-btn
          v-if="draft.groups.length < LIMITS.groups"
          flat dense no-caps icon="mdi-plus-box-multiple-outline" class="gss-add" :label="t('campaignSettings.generic.addGroup')"
          @click="addRow(draft.groups, { id: newId('g'), name: '', stats: [] })"
        />
      </div>

      <!-- Gauges -->
      <div class="form-section">
        <div class="field-label">{{ t('campaignSettings.generic.gauges') }}</div>
        <div class="field-hint">{{ t('campaignSettings.generic.gaugesHint') }}</div>
        <div v-for="(gauge, i) in draft.gauges" :key="gauge.id" class="gss-row">
          <q-input v-model="gauge.name" outlined dense dark color="primary" class="gss-grow" :data-row="gauge.id" :maxlength="LIMITS.gaugeName" :label="t('campaignSettings.generic.gaugeName')" />
          <ColorField v-model="gauge.color" class="gss-color" :label="t('campaignSettings.generic.gaugeColor')" />
          <q-input v-model.number="gauge.max" type="number" :min="1" outlined dense dark color="primary" class="gss-num" :label="t('campaignSettings.generic.gaugeMax')" />
          <q-btn flat round dense icon="mdi-close" :aria-label="t('campaignSettings.generic.removeGauge', { name: gauge.name })" @click="draft.gauges.splice(i, 1)" />
        </div>
        <q-btn
          v-if="draft.gauges.length < LIMITS.gauges"
          flat dense no-caps icon="add" class="gss-add" :label="t('campaignSettings.generic.addGauge')"
          @click="addRow(draft.gauges, { id: newId('j'), name: '', color: '#5b8def', max: 10 })"
        />
      </div>

      <!-- Defense and initiative -->
      <div class="form-section">
        <div class="field-label">{{ t('campaignSettings.generic.defenseInitiative') }}</div>
        <div class="gss-row">
          <q-toggle v-model="draft.defense.enabled" color="primary" :label="t('campaignSettings.generic.defenseOn')" />
          <q-input v-if="draft.defense.enabled" v-model="draft.defense.name" outlined dense dark color="primary" class="gss-grow" :maxlength="LIMITS.gaugeName" :label="t('campaignSettings.generic.defenseName')" />
        </div>
        <div class="gss-row">
          <q-select
            v-model="draft.initiative.dieSides" :options="INITIATIVE_DICE.map((d) => ({ value: d, label: `d${d}` }))"
            emit-value map-options outlined dense dark color="primary" class="gss-die" :label="t('campaignSettings.generic.initiativeDie')"
          />
          <q-select
            v-model="draft.initiative.statId" :options="initiativeOptions"
            emit-value map-options outlined dense dark color="primary" class="gss-grow" :label="t('campaignSettings.generic.initiativeStat')"
          />
        </div>
      </div>

      <div v-if="error" class="dialog-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ error }}</span>
      </div>
      <div class="gss-foot">
        <q-btn v-if="dirty" flat no-caps :label="t('campaignSettings.generic.reset')" @click="reset" />
        <q-btn unelevated no-caps class="btn-submit" color="primary" text-color="dark" :loading="saving" :disable="!dirty" :label="t('campaignSettings.generic.save')" @click="save" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';
import { CampaignStore } from 'src/stores/campaign';
import { apiErrorMessage } from 'src/plugin/apiError';
import notify from 'src/plugin/notify';
import ColorField from 'src/components/form/ColorField.vue';
import {
  ADD_DICE, INITIATIVE_DICE, LIMITS, UNDER_DICE, newId, parseConfig, type GenericConfig, type RollMode,
} from 'src/game-systems/generic/types';

/**
 * Settings of the generic system for this campaign (GM, campaign settings, "System" tab): dice,
 * groups of named stats, gauges, defense, initiative. Saved on its own route; the sheets of every
 * member follow at once (SignalR GameSystemConfigChanged).
 */
const { t } = useI18n();
const campaignStore = CampaignStore();

const stored = computed(() => campaignStore.currentCampaign?.gameSystemConfig ?? null);
const draft = ref<GenericConfig>(parseConfig(stored.value));
const saving = ref(false);
const error = ref('');

// Another page (or the GM's other window) saved: start again from the saved settings, unless editing.
watch(stored, (v) => { if (!dirty.value) draft.value = parseConfig(v); });

const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(parseConfig(stored.value)));
const statCount = computed(() => draft.value.groups.reduce((n, g) => n + g.stats.length, 0));
const initiativeOptions = computed(() => [
  { value: null, label: t('campaignSettings.generic.initiativeNone') },
  ...draft.value.groups.flatMap((g) => g.stats.map((s) => ({ value: s.id, label: g.name ? `${s.name} (${g.name})` : s.name }))),
]);
const example = computed(() => draft.value.rollMode === 'under'
  ? t('campaignSettings.generic.exampleUnder', { die: `1d${draft.value.dieSides}` })
  : t('campaignSettings.generic.exampleAdd', { die: `${draft.value.dieCount}d${draft.value.dieSides}` }));

function onMode(mode: RollMode) {
  if (mode === 'under') { draft.value.dieCount = 1; draft.value.dieSides = 100; }
  else if (!(ADD_DICE as readonly number[]).includes(draft.value.dieSides)) draft.value.dieSides = 20;
}

function move<T>(list: T[], index: number, dir: -1 | 1) {
  const to = index + dir;
  if (to < 0 || to >= list.length) return;
  const [item] = list.splice(index, 1);
  if (item !== undefined) list.splice(to, 0, item);
}

/** Adds a line and puts the cursor in its name, ready to type. */
function addRow<T extends { id: string }>(list: T[], row: T) {
  list.push(row);
  void nextTick(() => {
    // QInput puts the attribute on its native input (or on its wrapper): both handled.
    const el = document.querySelector<HTMLElement>(`[data-row="${row.id}"]`);
    (el instanceof HTMLInputElement ? el : el?.querySelector('input'))?.focus();
  });
}

function reset() {
  draft.value = parseConfig(stored.value);
  error.value = '';
}

async function save() {
  const id = campaignStore.currentCampaign?.id;
  if (!id) return;
  saving.value = true;
  error.value = '';
  try {
    const res = await api.put<GenericConfig>(`/campaign/${id}/system-config`, draft.value);
    const json = JSON.stringify(res.data);
    if (campaignStore.currentCampaign) campaignStore.currentCampaign = { ...campaignStore.currentCampaign, gameSystemConfig: json };
    draft.value = parseConfig(json);
    notify.doneNotify(t('campaignSettings.generic.saved'));
  } catch (e) {
    // The settings stay as typed, with the server's reason.
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
@use './settings-form';
.gss-toggle { border: 1px solid var(--sd-line); border-radius: 4px; }
.gss-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.gss-grow { flex: 1; min-width: 140px; }
.gss-num { width: 110px; }
.gss-die { width: 110px; }
.gss-color { width: 170px; }
.gss-example { font-family: var(--sd-mono); font-size: 0.8125rem; color: var(--sd-gold); }
.gss-group {
  display: flex; flex-direction: column; gap: 6px;
  padding: 10px 12px; border: 1px solid var(--sd-line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.35);
}
.gss-stat { padding-left: 16px; }
.gss-add { align-self: flex-start; }
.gss-foot { display: flex; justify-content: flex-end; gap: 8px; }
</style>
