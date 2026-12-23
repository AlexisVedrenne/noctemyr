<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog lb-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('game.lightBatch.title')"
        :subtitle="t('game.lightBatch.subtitle')"
        icon="mdi-auto-fix"
        :title-id="titleId"
        @close="open = false"
      />

      <div class="seuil-dialog-body">
        <div class="lb-options">
          <q-btn-toggle
            v-if="stages.length > 1"
            v-model="scope"
            no-caps unelevated dense
            toggle-color="primary" toggle-text-color="dark" text-color="grey-5"
            class="lb-scope"
            :options="[
              { label: t('game.lightBatch.scopeStage'), value: 'stage' },
              { label: t('game.lightBatch.scopeMap', { n: stages.length }), value: 'map' },
            ]"
          />
          <q-toggle v-model="onlyStill" dense dark color="primary" :label="t('game.lightBatch.onlyStill')" />
        </div>

        <div v-if="loading" class="lb-state"><q-spinner size="28px" color="primary" /></div>
        <div v-else-if="loadError" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" /><span>{{ loadError }}</span>
        </div>
        <p v-else-if="groups.length === 0" class="lb-state">{{ t(onlyStill ? 'game.lightBatch.emptyStill' : 'game.lightBatch.empty') }}</p>

        <template v-else>
          <p class="lb-hint">{{ t('game.lightBatch.hint') }}</p>
          <ul class="lb-groups">
            <li v-for="g in groups" :key="g.color" class="lb-group">
              <LightAnimationPreview
                :color="g.color" :animation="choice[g.color] ?? 'none'"
                :speed="presetOf(g.color).speed" :strength="presetOf(g.color).strength"
                :size="52"
              />
              <div class="lb-group-text">
                <span class="lb-group-title">
                  <span class="lb-swatch" :style="{ background: g.color }" aria-hidden="true" />
                  <span class="lb-hex">{{ g.color }}</span>
                  <span class="lb-count">{{ t('game.lightBatch.count', g.lights.length) }}</span>
                </span>
                <span v-if="g.labels" class="lb-group-sub">{{ g.labels }}</span>
              </div>
              <q-select
                :model-value="choice[g.color] ?? 'none'"
                :options="animationOptions"
                :aria-label="t('game.lightBatch.animationFor', { color: g.color })"
                emit-value map-options
                outlined dense dark color="primary"
                options-dark popup-content-class="sg-pop"
                class="lb-select"
                @update:model-value="(v) => (choice[g.color] = v)"
              />
            </li>
          </ul>
        </template>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" /><span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="open = false" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          icon="mdi-auto-fix"
          :label="t('game.lightBatch.apply', changes.length)"
          :disable="changes.length === 0"
          :loading="saving"
          @click="apply"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
/**
 * Gives an animation to many placed lights at once (lights placed before animations existed).
 * Lights are grouped by colour (a map's torches usually share one), each group gets a guessed
 * animation (guessAnimation) the GM can change; speed and strength come from the preset, the
 * colour is kept. One request for the whole map (PUT map/{id}/lights/animations).
 */
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { api } from 'src/boot/axios';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { LightSourceStore } from 'src/stores/lightSource';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import LightAnimationPreview from 'src/components/game/lights/LightAnimationPreview.vue';
import { LIGHT_ANIMATIONS, LIGHT_PRESETS, guessAnimation, type LightAnimation } from 'src/pixi/lightAnimations';
import { normalizeHex } from 'src/utils/color';
import { apiErrorMessage } from 'src/plugin/apiError';

const props = defineProps<{
  mapId: string;
  stageId: string;
  /** Levels of the map (names shown per group when the whole map is chosen). */
  stages: MapStageDto[];
}>();

const open = defineModel<boolean>({ default: false });
const { t } = useI18n();
const $q = useQuasar();
const lightStore = LightSourceStore();
const titleId = `lb-${Math.random().toString(36).slice(2, 8)}`;

const scope = ref<'stage' | 'map'>('stage');
const onlyStill = ref(true);
const lights = ref<LightSourceDto[]>([]);
const loading = ref(false);
const loadError = ref('');
const saving = ref(false);
const error = ref('');
/** Animation chosen for each colour group. */
const choice = ref<Record<string, LightAnimation>>({});

const animationOptions = computed(() =>
  LIGHT_ANIMATIONS.map((value) => ({
    value,
    label: t(`character.configDialog.light.anim${value.charAt(0).toUpperCase()}${value.slice(1)}`),
  })),
);

interface Group { color: string; lights: LightSourceDto[]; labels: string }

const groups = computed<Group[]>(() => {
  const byColor = new Map<string, LightSourceDto[]>();
  for (const l of lights.value) {
    if (onlyStill.value && l.animation !== 'none') continue;
    const color = normalizeHex(l.colorHex) ?? '#ffc864';
    const list = byColor.get(color) ?? [];
    list.push(l);
    byColor.set(color, list);
  }
  const stageName = (id: string) => props.stages.find((s) => s.id === id)?.name ?? '';
  return [...byColor.entries()]
    .map(([color, list]) => {
      const names = new Set<string>();
      for (const l of list) if (l.label) names.add(l.label);
      if (scope.value === 'map') for (const l of list) names.add(stageName(l.mapStageId));
      return { color, lights: list, labels: [...names].filter(Boolean).slice(0, 4).join(' · ') };
    })
    .sort((a, b) => b.lights.length - a.lights.length);
});

function presetOf(color: string) {
  return LIGHT_PRESETS[choice.value[color] ?? 'none'];
}

/** Lights whose animation actually changes. */
const changes = computed(() =>
  groups.value.flatMap((g) => {
    const kind = choice.value[g.color] ?? 'none';
    const preset = LIGHT_PRESETS[kind];
    return g.lights
      .filter((l) => !(l.animation === kind && l.animationSpeed === preset.speed && l.animationIntensity === preset.strength))
      .map((l) => ({ lightId: l.id, animation: kind, animationSpeed: preset.speed, animationIntensity: preset.strength }));
  }),
);

// New groups get a guessed animation; a choice already made is kept.
watch(groups, (gs) => {
  for (const g of gs) choice.value[g.color] ??= guessAnimation(g.color);
});

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    if (scope.value === 'stage') {
      lights.value = [...lightStore.getByStage(props.stageId)];
    } else {
      const lists = await Promise.all(
        props.stages.map((s) => api.get<LightSourceDto[]>(`/map/stage/${s.id}/lights`).then((r) => r.data)),
      );
      lights.value = lists.flat();
    }
  } catch (e) {
    loadError.value = apiErrorMessage(e);
    lights.value = [];
  } finally {
    loading.value = false;
  }
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  error.value = '';
  choice.value = {};
  scope.value = 'stage';
  onlyStill.value = true;
  void load();
});
watch(scope, () => { if (open.value) void load(); });

async function apply() {
  if (changes.value.length === 0) return;
  saving.value = true;
  error.value = '';
  try {
    const n = await lightStore.setAnimations(props.mapId, changes.value);
    $q.notify({ type: 'positive', message: t('game.lightBatch.done', n) });
    open.value = false;
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
.lb-dialog { width: 560px; max-width: 94vw; }
.lb-options { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.lb-scope { border: 1px solid var(--sd-line-soft); border-radius: 4px; }
.lb-state { display: flex; justify-content: center; padding: 24px 0; margin: 0; color: var(--sd-ink-muted); }
.lb-hint { margin: 4px 0 0; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.lb-groups { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.lb-group {
  display: flex; align-items: center; gap: 12px;
  padding: 8px 10px;
  border: 1px solid var(--sd-line-soft); border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
}
.lb-group-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.lb-group-title { display: flex; align-items: center; gap: 8px; color: var(--sd-ink); }
.lb-swatch { width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(255, 255, 255, 0.25); flex: none; }
.lb-hex { font-family: var(--sd-mono); font-size: 0.8125rem; }
.lb-count { font-size: 0.75rem; color: var(--sd-gold); }
.lb-group-sub { font-size: 0.75rem; color: var(--sd-ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-select { width: 180px; flex: none; }

@media (max-width: 520px) {
  .lb-group { flex-wrap: wrap; }
  .lb-select { width: 100%; }
}
</style>
