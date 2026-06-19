<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="campaign-dialog">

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
        <button class="close-btn" type="button" @click="onDialogCancel">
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
          :error="!!errors.description"
          :error-message="errors.description"
          @update:model-value="errors.description = ''"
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

        <!-- Popup info système -->
        <q-dialog v-model="systemInfoOpen">
          <div class="system-info-dialog">
            <div class="system-info-header">
              <img
                v-if="systemInfoTarget?.iconUrl"
                :src="systemInfoTarget.iconUrl"
                class="system-info-icon"
                alt=""
              />
              <q-icon v-else name="mdi-dice-multiple-outline" size="28px" color="primary" />
              <span class="system-info-title">{{ systemInfoTarget?.label }}</span>
              <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" @click="systemInfoOpen = false" />
            </div>
            <div v-if="systemInfoTarget?.description" class="system-info-description">
              {{ systemInfoTarget.description }}
            </div>
            <div v-if="systemInfoTarget?.rulesContent" class="system-info-rules">
              <div class="system-info-rules-title">{{ $t('campaign.form.systemInfoRules') }}</div>
              <div class="system-info-rules-content" v-html="markdownToHtml(systemInfoTarget.rulesContent)" />
            </div>
            <div v-if="!systemInfoTarget?.description && !systemInfoTarget?.rulesContent" class="system-info-empty">
              {{ $t('campaign.form.systemInfoEmpty') }}
            </div>
          </div>
        </q-dialog>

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
          @click="submitForm"
        />
      </div>

    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { useRoute } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { GameSystemStore } from 'src/stores/gameSystem';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import MediaUploader from 'src/components/media/MediaUploader.vue';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const props = defineProps<{
  onSubmit?: (data: CampaignDto) => Promise<void> | void;
  campaign?: CampaignDto | null;
  mode?: 'create' | 'edit';
}>();

const { t } = useI18n();
const route = useRoute();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();
const loading = ref(false);
const isEdit = computed(() => props.mode === 'edit' || !!props.campaign?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const errors = ref({ name: '', description: '' });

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
  world: { id: String(route.params.id || '') },
  worldId: String(route.params.id || ''),
});

onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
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
  errors.value = { name: '', description: '' };
  if (!form.value.name?.trim()) errors.value.name = t('campaign.form.errorName');
  if (!form.value.description?.trim()) errors.value.description = t('campaign.form.errorDescription');
  return !errors.value.name && !errors.value.description;
}

async function submitForm() {
  if (!validate()) return;
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const campaignId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(campaignId);
      await campaignStore.updateCampign(form.value);
    } else {
      await campaignStore.createCampaign(form.value);
    }
    onDialogOK();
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

// ── System info dialog ──
.system-info-dialog {
  width: 480px;
  max-width: 96vw;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.95);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  overflow: hidden;
}

.system-info-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.system-info-icon {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}

.system-info-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.system-info-description {
  padding: 16px 20px 8px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  line-height: 1.6;
  flex-shrink: 0;
}

.system-info-rules {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  padding: 0 20px 20px;
}

.system-info-rules-title {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.45);
  margin-bottom: 8px;
}

.system-info-rules-content {
  flex: 1;
  overflow-y: auto;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(238, 242, 255, 0.80);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.10);
  border-radius: 8px;
  padding: 14px 16px;
  margin: 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.25); border-radius: 2px; }

  :deep(p) { margin: 0 0 0.7em; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(h1) { font-family: 'Gloock', serif; font-size: 1.15rem; color: #EEF2FF; margin: 0.8em 0 0.4em; }
  :deep(h2) { font-family: 'Gloock', serif; font-size: 1rem; color: #C4B5FD; margin: 0.7em 0 0.3em; }
  :deep(h3) { font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 600; color: #A78BFA; margin: 0.6em 0 0.25em; }
  :deep(strong) { color: #EEF2FF; font-weight: 700; }
  :deep(em) { color: #FBBF24; font-style: italic; }
  :deep(ul), :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0; }
  :deep(li) { margin: 0.2em 0; }
  :deep(blockquote) { border-left: 3px solid rgba(99, 102, 241, 0.50); padding-left: 10px; color: rgba(165, 180, 252, 0.70); margin: 0.5em 0; }
  :deep(hr) { border: none; border-top: 1px solid rgba(167, 139, 250, 0.20); margin: 0.8em 0; }
}

.system-info-empty {
  padding: 20px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.45);
  text-align: center;
}
</style>
