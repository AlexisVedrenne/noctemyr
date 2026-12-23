<template>
  <q-dialog v-model="open" persistent maximized-mobile @before-show="reset">
    <div ref="rootRef" class="seuil-dialog seuil-dialog--wide gse" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('campaignSettings.generic.editorTitle')"
        :subtitle="t('campaignSettings.generic.hint')"
        icon="mdi-tune-variant"
        :title-id="titleId"
        @close="requestClose"
      />

      <div class="gse-body">
        <!-- Sections -->
        <nav class="gse-nav" :aria-label="t('campaignSettings.generic.sections')">
          <button v-for="s in sections" :key="s.id" type="button" class="gse-nav-btn" @click="goTo(s.id)">
            <q-icon :name="s.icon" size="16px" />{{ s.label }}
          </button>
        </nav>

        <!-- Form -->
        <div ref="formRef" class="gse-form">
          <section id="gse-dice" class="gse-section">
            <h3 class="gse-title">{{ t('campaignSettings.generic.rolls') }}</h3>
            <q-btn-toggle
              v-model="draft.rollMode"
              no-caps unelevated spread
              toggle-color="primary" toggle-text-color="dark" color="transparent" text-color="grey-4"
              class="gse-toggle"
              :options="[
                { value: 'add', label: t('campaignSettings.generic.modeAdd') },
                { value: 'under', label: t('campaignSettings.generic.modeUnder') },
              ]"
              @update:model-value="onMode"
            />
            <div class="gse-row">
              <q-input
                v-if="draft.rollMode === 'add'"
                v-model.number="draft.dieCount" type="number" :min="1" :max="10"
                outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.dieCount')"
              />
              <q-select
                v-model="draft.dieSides" :options="(draft.rollMode === 'add' ? ADD_DICE : UNDER_DICE).map((d) => ({ value: d, label: `d${d}` }))"
                emit-value map-options outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.die')"
              />
              <span class="gse-example">{{ example }}</span>
            </div>
          </section>

          <section id="gse-groups" class="gse-section">
            <h3 class="gse-title">{{ t('campaignSettings.generic.groups') }}</h3>
            <p class="gse-hint">{{ t('campaignSettings.generic.groupsHint') }}</p>
            <div v-for="(group, gi) in draft.groups" :key="group.id" class="gse-group">
              <div class="gse-row">
                <q-input v-model="group.name" outlined dense dark color="primary" class="gse-grow" :data-row="group.id" :maxlength="LIMITS.name" :label="t('campaignSettings.generic.groupName')" />
                <q-select
                  v-if="draft.rollMode === 'add'"
                  v-model="group.modifier" :options="modifierOptions"
                  emit-value map-options outlined dense dark color="primary" class="gse-mod" :label="t('campaignSettings.generic.modifier')"
                >
                  <template #option="scope">
                    <q-item v-bind="scope.itemProps">
                      <q-item-section>
                        <q-item-label>{{ scope.opt.label }}</q-item-label>
                        <q-item-label caption>{{ scope.opt.caption }}</q-item-label>
                      </q-item-section>
                    </q-item>
                  </template>
                </q-select>
                <div class="gse-acts">
                  <q-btn flat round dense icon="mdi-arrow-up" :disable="gi === 0" :aria-label="t('campaignSettings.generic.moveUp', { name: group.name })" @click="move(draft.groups, gi, -1)" />
                  <q-btn flat round dense icon="mdi-arrow-down" :disable="gi === draft.groups.length - 1" :aria-label="t('campaignSettings.generic.moveDown', { name: group.name })" @click="move(draft.groups, gi, 1)" />
                  <q-btn flat round dense icon="mdi-delete-outline" :aria-label="t('campaignSettings.generic.removeGroup', { name: group.name })" @click="draft.groups.splice(gi, 1)" />
                </div>
              </div>
              <p v-if="gi === 0" class="gse-hint gse-hint--small">{{ t('campaignSettings.generic.firstGroupHint') }}</p>
              <div v-for="(stat, si) in group.stats" :key="stat.id" class="gse-row gse-stat">
                <q-input v-model="stat.name" outlined dense dark color="primary" class="gse-grow" :data-row="stat.id" :maxlength="LIMITS.name" :label="t('campaignSettings.generic.statName')" />
                <q-input v-model.number="stat.default" type="number" outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.statDefault')" />
                <div class="gse-acts">
                  <q-btn flat round dense icon="mdi-arrow-up" :disable="si === 0" :aria-label="t('campaignSettings.generic.moveUp', { name: stat.name })" @click="move(group.stats, si, -1)" />
                  <q-btn flat round dense icon="mdi-arrow-down" :disable="si === group.stats.length - 1" :aria-label="t('campaignSettings.generic.moveDown', { name: stat.name })" @click="move(group.stats, si, 1)" />
                  <q-btn flat round dense icon="mdi-close" :aria-label="t('campaignSettings.generic.removeStat', { name: stat.name })" @click="group.stats.splice(si, 1)" />
                </div>
              </div>
              <q-btn
                flat dense no-caps icon="add" class="gse-add" :label="t('campaignSettings.generic.addStat')"
                :disable="statCount >= LIMITS.stats"
                @click="addRow(group.stats, { id: newId('s'), name: '', default: 0 })"
              />
            </div>
            <q-btn
              v-if="draft.groups.length < LIMITS.groups"
              flat dense no-caps icon="mdi-plus-box-multiple-outline" class="gse-add" :label="t('campaignSettings.generic.addGroup')"
              @click="addRow(draft.groups, { id: newId('g'), name: '', modifier: 'value', stats: [] })"
            />
          </section>

          <section id="gse-gauges" class="gse-section">
            <h3 class="gse-title">{{ t('campaignSettings.generic.gauges') }}</h3>
            <p class="gse-hint">{{ t('campaignSettings.generic.gaugesHint') }}</p>
            <!-- HP: typed on each sheet, or base + a stat × a factor -->
            <div class="gse-gauge">
              <div class="gse-row">
                <span class="gse-hp-label">{{ t('game.genericSheet.hp') }}</span>
                <q-select
                  v-model="draft.hp.statId" :options="maxStatOptions" emit-value map-options outlined dense dark color="primary"
                  class="gse-grow" :label="t('campaignSettings.generic.maxFrom', { name: t('game.genericSheet.hp') })"
                />
              </div>
              <div v-if="draft.hp.statId" class="gse-row gse-formula">
                <q-input v-model.number="draft.hp.base" type="number" :min="1" outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.base')" />
                <span class="gse-op">+ {{ statName(draft.hp.statId) }} ×</span>
                <q-input v-model.number="draft.hp.factor" type="number" step="0.5" outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.factor')" />
              </div>
            </div>
            <div v-for="(gauge, i) in draft.gauges" :key="gauge.id" class="gse-gauge">
              <div class="gse-row">
                <q-input v-model="gauge.name" outlined dense dark color="primary" class="gse-grow" :data-row="gauge.id" :maxlength="LIMITS.gaugeName" :label="t('campaignSettings.generic.gaugeName')" />
                <ColorField v-model="gauge.color" class="gse-color" :label="t('campaignSettings.generic.gaugeColor')" />
                <q-btn flat round dense icon="mdi-close" :aria-label="t('campaignSettings.generic.removeGauge', { name: gauge.name })" @click="draft.gauges.splice(i, 1)" />
              </div>
              <div class="gse-row gse-formula">
                <q-input
                  v-model.number="gauge.max" type="number" :min="0" outlined dense dark color="primary" class="gse-base"
                  :label="gauge.statId ? t('campaignSettings.generic.base') : t('campaignSettings.generic.gaugeMax')"
                />
                <q-select
                  v-model="gauge.statId" :options="maxStatOptions" emit-value map-options outlined dense dark color="primary"
                  class="gse-grow" :label="t('campaignSettings.generic.plusStat')"
                />
                <template v-if="gauge.statId">
                  <span class="gse-op">×</span>
                  <q-input v-model.number="gauge.factor" type="number" step="0.5" outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.factor')" />
                </template>
              </div>
            </div>
            <q-btn
              v-if="draft.gauges.length < LIMITS.gauges"
              flat dense no-caps icon="add" class="gse-add" :label="t('campaignSettings.generic.addGauge')"
              @click="addRow(draft.gauges, { id: newId('j'), name: '', color: '#5b8def', max: 10, statId: null, factor: 1 })"
            />
          </section>

          <section id="gse-combat" class="gse-section">
            <h3 class="gse-title">{{ t('campaignSettings.generic.defenseInitiative') }}</h3>
            <div class="gse-row">
              <q-toggle v-model="draft.defense.enabled" color="primary" :label="t('campaignSettings.generic.defenseOn')" />
              <q-input v-if="draft.defense.enabled" v-model="draft.defense.name" outlined dense dark color="primary" class="gse-grow" :maxlength="LIMITS.gaugeName" :label="t('campaignSettings.generic.defenseName')" />
            </div>
            <div class="gse-row">
              <q-select
                v-model="draft.initiative.dieSides" :options="INITIATIVE_DICE.map((d) => ({ value: d, label: `d${d}` }))"
                emit-value map-options outlined dense dark color="primary" class="gse-num" :label="t('campaignSettings.generic.initiativeDie')"
              />
              <q-select
                v-model="draft.initiative.statId" :options="initiativeOptions"
                emit-value map-options outlined dense dark color="primary" class="gse-grow" :label="t('campaignSettings.generic.initiativeStat')"
              />
            </div>
          </section>
        </div>

        <!-- Live preview: the sheet as players will see it, and a few rolls -->
        <aside class="gse-preview" :aria-label="t('campaignSettings.generic.preview')">
          <div class="gse-preview-head">
            <q-icon name="mdi-eye-outline" size="16px" />{{ t('campaignSettings.generic.preview') }}
          </div>
          <div class="gse-sheet" :style="themeVars">
            <GenericCharacterSheet
              character-id="preview" :sheet-data="sampleSheet" :can-edit="false" :in-combat="false"
              :config="draft"
            />
          </div>
          <div v-if="sampleRolls.length" class="gse-rolls">
            <div class="gse-rolls-title">{{ t('campaignSettings.generic.sampleRolls') }}</div>
            <div v-for="r in sampleRolls" :key="r.id" class="gse-roll">
              <span class="gse-roll-name">{{ r.name }}</span>
              <code class="gse-roll-formula">{{ r.formula }}</code>
            </div>
          </div>
        </aside>
      </div>

      <div class="seuil-dialog-foot">
        <div v-if="error" class="gse-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ error }}</span>
        </div>
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="requestClose" />
        <q-btn
          unelevated no-caps class="seuil-dialog-ok" :loading="saving" :disable="!dirty"
          :label="t('campaignSettings.generic.save')" @click="save"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';
import { CampaignStore } from 'src/stores/campaign';
import { apiErrorMessage } from 'src/plugin/apiError';
import notify from 'src/plugin/notify';
import ColorField from 'src/components/form/ColorField.vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { sheetThemeVars } from 'src/game-systems/core/sheetTheme';
import GenericCharacterSheet from 'src/game-systems/generic/GenericCharacterSheet.vue';
import {
  ADD_DICE, INITIATIVE_DICE, LIMITS, MODIFIERS, UNDER_DICE, newId, parseConfig, rollFor,
  type GenericConfig, type Modifier, type RollMode,
} from 'src/game-systems/generic/types';

/**
 * Editor of the generic system's settings (GM, opened from the campaign settings, "System" tab):
 * dice, groups of named stats with their modifier, gauges, defense, initiative; the sheet as the
 * players will see it on the right, live. Saved on its own route; every open sheet follows
 * (SignalR GameSystemConfigChanged).
 */
const open = defineModel<boolean>({ default: false });
const { t } = useI18n();
const campaignStore = CampaignStore();
const titleId = `gse-${Math.random().toString(36).slice(2, 8)}`;
const rootRef = ref<HTMLElement | null>(null);
const formRef = ref<HTMLElement | null>(null);

const stored = computed(() => campaignStore.currentCampaign?.gameSystemConfig ?? null);
const draft = ref<GenericConfig>(parseConfig(stored.value));
const saving = ref(false);
const error = ref('');

const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(parseConfig(stored.value)));
const statCount = computed(() => draft.value.groups.reduce((n, g) => n + g.stats.length, 0));
const initiativeOptions = computed(() => [
  { value: null, label: t('campaignSettings.generic.initiativeNone') },
  ...draft.value.groups.flatMap((g) => g.stats.map((s) => ({ value: s.id, label: g.name ? `${s.name} (${g.name})` : s.name }))),
]);
// A maximum's stat: none (typed on each sheet) or a stat of the groups.
const maxStatOptions = computed(() => [
  { value: null, label: t('campaignSettings.generic.maxTyped') },
  ...draft.value.groups.flatMap((g) => g.stats.map((s) => ({ value: s.id, label: g.name ? `${s.name} (${g.name})` : s.name }))),
]);
const statName = (id: string | null) => draft.value.groups.flatMap((g) => g.stats).find((s) => s.id === id)?.name ?? '';
const modifierOptions = computed(() => MODIFIERS.map((m) => ({
  value: m, label: t(`campaignSettings.generic.mod_${m}`), caption: t(`campaignSettings.generic.mod_${m}Hint`),
})));
const example = computed(() => draft.value.rollMode === 'under'
  ? t('campaignSettings.generic.exampleUnder', { die: `1d${draft.value.dieSides}` })
  : t('campaignSettings.generic.exampleAdd', { die: `${draft.value.dieCount}d${draft.value.dieSides}` }));

const sections = computed(() => [
  { id: 'gse-dice', icon: 'mdi-dice-multiple-outline', label: t('campaignSettings.generic.rolls') },
  { id: 'gse-groups', icon: 'mdi-format-list-bulleted', label: t('campaignSettings.generic.groups') },
  { id: 'gse-gauges', icon: 'mdi-gauge', label: t('campaignSettings.generic.gauges') },
  { id: 'gse-combat', icon: 'mdi-shield-outline', label: t('campaignSettings.generic.defenseInitiative') },
]);
function goTo(id: string) {
  formRef.value?.querySelector(`#${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Preview: plausible values so the medallions and bonuses say something ──

const SAMPLE_DND = [15, 12, 14, 10, 13, 8];
const SAMPLE_ADD = [3, 1, 2, 0, 2, 1];
function sampleValue(modifier: Modifier, i: number): number {
  if (draft.value.rollMode === 'under') return 35 + ((i * 13) % 40);
  return modifier === 'dnd' ? SAMPLE_DND[i % 6]! : SAMPLE_ADD[i % 6]!;
}
// A group with starting values shows them; a group left at 0 everywhere shows sample values.
const sampleSheet = computed(() => {
  const values: Record<string, number> = {};
  for (const g of draft.value.groups) {
    const sample = g.stats.every((s) => s.default === 0);
    g.stats.forEach((s, i) => { values[s.id] = sample ? sampleValue(g.modifier, i) : s.default; });
  }
  return JSON.stringify({
    values, extras: [], pvMax: 12, pvCurrent: 9,
    gauges: Object.fromEntries(draft.value.gauges.map((g) => [g.id, { current: Math.ceil(g.max * 0.7), max: g.max }])),
    defense: 12,
    abilities: [{ id: 'sample', name: t('campaignSettings.generic.sampleAbility'), description: t('campaignSettings.generic.sampleAbilityDesc'), roll: '2d6+2' }],
  });
});
const sampleRolls = computed(() => {
  const values = (JSON.parse(sampleSheet.value) as { values: Record<string, number> }).values;
  return draft.value.groups
    .map((g) => ({ g, s: g.stats[0] }))
    .filter((x) => x.s && x.s.name.trim())
    .map(({ g, s }) => ({ id: s!.id, name: s!.name, formula: rollFor(draft.value, values[s!.id] ?? 0, s!.name, g.modifier).replace(/ \[.*\]$/, '') }));
});
const themeVars = sheetThemeVars();

// ── Editing ────────────────────────────────────────────────────────────────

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
    const el = rootRef.value?.querySelector<HTMLElement>(`[data-row="${row.id}"]`);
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
    open.value = false;
  } catch (e) {
    // The settings stay as typed, with the server's reason.
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

const { confirm, open: confirming } = useSeuilConfirm();
async function requestClose() {
  if (confirming.value) return;
  if (!dirty.value) { open.value = false; return; }
  if (await confirm({
    title: t('common.discardTitle'),
    message: t('common.discardMsg'),
    confirmLabel: t('common.discardBtn'),
    cancelLabel: t('common.cancel'),
    danger: true,
  })) open.value = false;
}

// Escape (persistent dialog): only when this editor is the top one (no list or confirmation above it).
useEscapeToCancel(() => { void requestClose(); }, () => {
  if (!open.value || confirming.value || document.querySelector('.q-menu')) return true;
  const dialogs = document.querySelectorAll('.q-dialog');
  const top = dialogs[dialogs.length - 1];
  return !rootRef.value || !top || !top.contains(rootRef.value);
});
</script>

<style scoped lang="scss">
.seuil-dialog--wide.gse { width: min(1280px, calc(100vw - 32px)); height: 90vh; display: flex; flex-direction: column; }
.gse-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 180px minmax(0, 1fr) minmax(300px, 400px); }

/* Sections */
.gse-nav { display: flex; flex-direction: column; gap: 2px; padding: 16px 10px; border-right: 1px solid var(--sd-line-soft); }
.gse-nav-btn {
  display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 0; border-radius: 4px;
  background: none; color: var(--sd-ink-muted); font: inherit; font-size: 0.8125rem; text-align: left; cursor: pointer;
}
.gse-nav-btn:hover, .gse-nav-btn:focus-visible { color: var(--sd-gold); background: rgba(253, 200, 0, 0.06); outline: none; }

/* Form */
.gse-form { overflow-y: auto; padding: 16px 20px 40px; display: flex; flex-direction: column; gap: 22px; }
.gse-section { display: flex; flex-direction: column; gap: 10px; scroll-margin-top: 12px; }
.gse-title { margin: 0; font-family: var(--sd-display); font-size: 1.15rem; font-weight: 400; color: var(--sd-ink); }
.gse-hint { margin: -4px 0 0; font-size: 0.75rem; line-height: 1.5; color: var(--sd-ink-muted); }
.gse-hint--small { margin: 0; color: var(--sd-ink-faint, var(--sd-ink-muted)); }
.gse-toggle { border: 1px solid var(--sd-line); border-radius: 4px; max-width: 420px; }
.gse-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.gse-grow { flex: 1; min-width: 150px; }
.gse-num { width: 110px; }
.gse-base { width: 160px; }
.gse-mod { width: 190px; }
.gse-color { width: 170px; }
.gse-acts { display: flex; }
.gse-example { font-family: var(--sd-mono); font-size: 0.8125rem; color: var(--sd-gold); }
.gse-group {
  display: flex; flex-direction: column; gap: 6px;
  padding: 10px 12px; border: 1px solid var(--sd-line-soft); border-left: 3px solid var(--sd-gold-line); border-radius: 6px;
  background: rgba(4, 8, 15, 0.35);
}
.gse-stat { padding-left: 16px; }
.gse-gauge { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; border: 1px solid var(--sd-line-soft); border-radius: 6px; }
.gse-formula { padding-left: 16px; }
.gse-hp-label { min-width: 40px; font-weight: 600; color: #ef4444; letter-spacing: 0.06em; }
.gse-op { font-family: var(--sd-mono); font-size: 0.8125rem; color: var(--sd-gold); }
.gse-add { align-self: flex-start; }

/* Preview */
.gse-preview { overflow-y: auto; padding: 16px; border-left: 1px solid var(--sd-line-soft); background: rgba(4, 8, 15, 0.45); display: flex; flex-direction: column; gap: 14px; }
.gse-preview-head { display: flex; align-items: center; gap: 6px; font-size: 0.6875rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.gse-sheet { container: sheet / inline-size; padding: 10px; border: 1px solid var(--sd-line-soft); border-radius: 8px; background: var(--sh-bg, #0b1120); }
.gse-rolls { display: flex; flex-direction: column; gap: 4px; }
.gse-rolls-title { font-size: 0.6875rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); margin-bottom: 2px; }
.gse-roll { display: flex; justify-content: space-between; gap: 8px; font-size: 0.8125rem; }
.gse-roll-name { color: var(--sd-ink); }
.gse-roll-formula { font-family: var(--sd-mono); color: var(--sd-gold); background: none; }

.gse-error { flex: 1; display: flex; align-items: center; gap: 6px; color: #fca5a5; font-size: 0.8125rem; }

@media (max-width: 1100px) {
  .gse-body { grid-template-columns: minmax(0, 1fr) minmax(280px, 340px); }
  .gse-nav { display: none; }
}
@media (max-width: 760px) {
  .seuil-dialog--wide.gse { height: 100%; }
  .gse-body { grid-template-columns: 1fr; overflow-y: auto; }
  .gse-form { overflow: visible; }
  .gse-preview { overflow: visible; border-left: 0; border-top: 1px solid var(--sd-line-soft); }
}
</style>
