<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="campaign-dialog">
    <!-- Inside the div: Quasar only gives pointer events to a div child of the dialog -->
    <q-form class="campaign-form" @submit="submitForm">

      <!-- Accent bar -->
      <div class="header-bar" />

      <!-- Header -->
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-map-marker-multiple-outline" size="16px" />
        </div>
        <span class="header-title">
          {{ isEdit ? $t('campaign.form.titleEdit') : $t('campaign.form.titleCreate') }}
        </span>
        <button class="close-btn" type="button" :aria-label="$t('common.close')" @click="onDialogCancel">
          <q-icon name="mdi-close" size="18px" />
        </button>
      </div>

      <!-- Body -->
      <div class="dialog-body">

        <!-- Cover -->
        <div class="cover-group">
          <div class="field-label">{{ $t('world.form.coverLabel') }}</div>
          <div class="cover-wrapper">
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="Campaign"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>
        </div>

        <!-- World: asked when the form is not opened from a world page -->
        <q-select
          v-if="!isEdit && needsWorld"
          v-model="pickedWorldId"
          :options="worldOptions"
          :label="$t('campaign.form.worldLabel')"
          outlined dense dark
          color="primary"
          emit-value map-options
          class="dialog-input"
          :error="!!errors.world"
          :error-message="errors.world"
          @update:model-value="errors.world = ''"
        >
          <template #prepend>
            <q-icon name="mdi-earth" color="primary" size="18px" />
          </template>
        </q-select>

        <!-- Nom -->
        <q-input
          v-model="form.name"
          :label="$t('campaign.form.nameLabel')"
          outlined dense dark
          color="primary"
          class="dialog-input"
          :error="!!errors.name"
          :error-message="errors.name"
          autofocus
          @update:model-value="errors.name = ''"
        >
          <template #prepend>
            <q-icon name="mdi-flag-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Description -->
        <q-input
          v-model="form.description"
          :label="$t('world.form.descriptionLabel')"
          type="textarea"
          outlined dark
          color="primary"
          autogrow
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-text-box-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Système de jeu (création uniquement) -->
        <div v-if="!isEdit" class="system-select-wrapper">
          <q-select
            v-model="form.gameSystemKey"
            :options="gameSystemOptions"
            :label="$t('campaign.form.gameSystemLabel')"
            outlined dense dark
            color="primary"
            emit-value map-options
            class="dialog-input"
            :hint="$t('campaign.form.gameSystemHint')"
          >
            <template #prepend>
              <img
                v-if="selectedSystem?.iconUrl"
                :src="selectedSystem.iconUrl"
                class="system-option-icon"
                alt=""
              />
              <q-icon v-else name="mdi-dice-multiple-outline" color="primary" size="18px" />
            </template>
            <template #option="scope">
              <q-item v-bind="scope.itemProps" class="system-option-item">
                <q-item-section avatar>
                  <img
                    v-if="scope.opt.iconUrl"
                    :src="scope.opt.iconUrl"
                    class="system-option-icon"
                    alt=""
                  />
                  <q-icon v-else name="mdi-dice-multiple-outline" color="primary" size="20px" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="system-option-label">{{ scope.opt.label }}</q-item-label>
                  <q-item-label caption class="system-option-desc" v-if="scope.opt.description">
                    {{ scope.opt.description }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-btn
                    flat round dense
                    icon="mdi-information-outline"
                    size="sm"
                    color="purple-3"
                    @click.stop="openSystemInfo(gameSystemStore.getByKey(scope.opt.value))"
                  />
                </q-item-section>
              </q-item>
            </template>
            <template #append>
              <q-btn
                v-if="selectedSystem"
                flat round dense
                icon="mdi-information-outline"
                size="sm"
                color="purple-3"
                @click.stop="openSystemInfo(selectedSystem)"
              />
            </template>
          </q-select>
        </div>

        <!-- Ambiance (création uniquement ; ensuite dans les paramètres) -->
        <div v-if="!isEdit" class="ambiance-group">
          <div class="field-label">{{ $t('ambiances.picker.label') }}</div>
          <div class="ambiance-hint">{{ $t('ambiances.picker.hint') }}</div>
          <AmbiancePicker v-model="ambiance" :preselected="defaultAmbianceFor(form.gameSystemKey)" />
        </div>
        <!-- Popup info système -->
        <GameSystemInfoDialog v-model="systemInfoOpen" :system="systemInfoTarget" />

      </div>

      <div v-if="submitError" class="form-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ submitError }}</span>
      </div>

      <!-- Footer -->
      <div class="dialog-footer">
        <button type="button" class="btn-cancel" @click="onDialogCancel">{{ $t('common.cancel') }}</button>
        <q-btn
          no-caps unelevated
          :label="isEdit ? $t('campaign.form.submitEdit') : $t('campaign.form.submitCreate')"
          :loading="loading"
          :disable="loading"
          class="btn-submit"
          type="submit"
        />
      </div>

    </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { useRoute } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import GameSystemInfoDialog from 'src/components/campaign/GameSystemInfoDialog.vue';
import { GameSystemStore } from 'src/stores/gameSystem';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import { apiErrorMessage } from 'src/plugin/apiError';
import AmbiancePicker from 'src/components/ambiance/AmbiancePicker.vue';
import { defaultAmbianceFor, type AmbianceKey } from 'src/ambiances/catalog';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const props = defineProps<{
  onSubmit?: (data: CampaignDto) => Promise<void> | void;
  campaign?: CampaignDto | null;
  mode?: 'create' | 'edit';
  /** World to create the campaign in; otherwise the world page's id, otherwise a picker. */
  worldId?: string;
}>();

const { t } = useI18n();
const route = useRoute();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();
const loading = ref(false);
const isEdit = computed(() => props.mode === 'edit' || !!props.campaign?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const errors = ref({ name: '', world: '' });
const worldStore = WorldStore();
const routeWorldId = route.name === 'worldDetail' ? String(route.params.id || '') : '';
const needsWorld = !props.worldId && !routeWorldId;
const pickedWorldId = ref<string | null>(worldStore.ownedWorlds.length === 1 ? (worldStore.ownedWorlds[0]?.id ?? null) : null);
const worldOptions = computed(() => worldStore.ownedWorlds.map((w) => ({ value: w.id, label: w.name })));
const submitError = ref('');

const gameSystemOptions = computed(() =>
  gameSystemStore.visibleSystems.map(s => ({
    value: s.key,
    label: s.label,
    iconUrl: s.iconUrl,
    description: s.description,
    rulesContent: s.rulesContent,
  }))
);

const selectedSystem = computed(() =>
  gameSystemStore.getByKey(form.value.gameSystemKey ?? 'simple-jdr')
);

const systemInfoOpen = ref(false);
const systemInfoTarget = ref<GameSystemDto | null>(null);

function openSystemInfo(sys: GameSystemDto | undefined | null) {
  if (!sys) return;
  systemInfoTarget.value = sys;
  systemInfoOpen.value = true;
}

const form = ref<CampaignDto>({
  name: '',
  description: '',
  gameSystemKey: 'simple-jdr',
  world: { id: props.worldId || routeWorldId },
  worldId: props.worldId || routeWorldId,
});

// Ambiance: the system's one first; it follows the system as long as it was not changed by hand.
const ambiance = ref<AmbianceKey>(defaultAmbianceFor(form.value.gameSystemKey));
watch(() => form.value.gameSystemKey, (key, old) => {
  if (ambiance.value === defaultAmbianceFor(old)) ambiance.value = defaultAmbianceFor(key);
});
onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
  // The default may be hidden or obsolete: start on the first system actually offered.
  const offered = gameSystemStore.visibleSystems;
  if (!props.campaign && offered.length && !offered.some((s) => s.key === form.value.gameSystemKey)) {
    form.value.gameSystemKey = offered[0]?.key ?? form.value.gameSystemKey;
  }
  if (props.campaign) {
    form.value = {
      id: props.campaign.id,
      name: props.campaign.name || '',
      description: props.campaign.description || '',
      cover: props.campaign.cover,
      world: props.campaign.world,
      worldId: props.campaign.worldId,
      updatedAt: props.campaign.updatedAt,
      createdAt: props.campaign.createdAt,
    } as CampaignDto;
  }
});

function validate() {
  errors.value = { name: '', world: '' };
  if (!form.value.name?.trim()) errors.value.name = t('campaign.form.errorName');
  if (!isEdit.value && needsWorld) {
    if (!pickedWorldId.value) errors.value.world = t('campaign.form.worldRequired');
    else form.value = { ...form.value, world: { id: pickedWorldId.value }, worldId: pickedWorldId.value };
  }
  return !errors.value.name && !errors.value.world;
}

async function submitForm() {
  if (!validate()) return;
  submitError.value = '';
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const campaignId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(campaignId);
      await campaignStore.updateCampign(form.value);
    } else {
      const id = await campaignStore.createCampaign({ ...form.value, ambianceKey: ambiance.value });
      // The cover needs the campaign's id: sent right after the creation (it was dropped before).
      if (id && mediaUploaderRef.value) {
        await mediaUploaderRef.value.upload(id);
        await campaignStore.fetchAll();
      }
    }
    onDialogOK();
  } catch (e: unknown) {
    // The dialog stays open with what was typed.
    submitError.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.campaign-dialog {
  width: 520px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

// ── Accent bar ──
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

// ── Header ──
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.45);
  display: flex;
  align-items: center;
  padding: 4px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: #EEF2FF;
    background: rgba(255, 255, 255, 0.06);
  }
}

// ── Body ──
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.25); border-radius: 2px; }
}

// ── Cover ──
.cover-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: rgba(165, 180, 252, 0.55);
}

.ambiance-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ambiance-hint {
  font-size: 12px;
  line-height: 1.4;
  color: rgba(200, 210, 240, 0.75);
  margin-bottom: 4px;
}

.cover-wrapper {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(167, 139, 250, 0.15);
  background: rgba(255, 255, 255, 0.03);
}

// ── Inputs (q-input + q-select) dark theme ──
.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }

  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }

  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }

  :deep(.q-field__label) {
    color: rgba(165, 180, 252, 0.55);
    font-family: 'Inter', sans-serif;
  }

  :deep(.q-field__native),
  :deep(.q-field__input) {
    color: #EEF2FF;
    font-family: 'Inter', sans-serif;
    font-size: 14px;
  }

  :deep(.q-field__native::placeholder) {
    color: rgba(165, 180, 252, 0.28);
  }

  :deep(.q-select__dropdown-icon) {
    color: rgba(165, 180, 252, 0.45);
  }

  :deep(.q-field--error .q-field__bottom) {
    color: #F87171;
    font-family: 'Inter', sans-serif;
    font-size: 11px;
  }
}

// ── Footer ──
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-family: 'Inter', sans-serif;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  transition: all 180ms ease !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

// ── System select ──
.system-select-wrapper {
  position: relative;
}

.system-option-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
  border-radius: 4px;
  flex-shrink: 0;
}

.system-option-item {
  min-height: 44px;
}

.system-option-label {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #EEF2FF;
  font-weight: 500;
}

.system-option-desc {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 260px;
}

.campaign-form {
  display: contents;
}

.form-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 20px 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #FECACA;
  font-size: 13px;
  line-height: 1.4;
}
</style>
