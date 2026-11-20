<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="world-dialog">
    <!-- Inside the div: Quasar only gives pointer events to a div child of the dialog -->
    <q-form class="world-form" @submit="submitForm">

      <!-- Accent bar -->
      <div class="header-bar" />

      <!-- Header -->
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-earth" size="16px" />
        </div>
        <span class="header-title">
          {{ isEdit ? $t('world.form.titleEdit') : $t('world.form.titleCreate') }}
        </span>
        <button class="close-btn" type="button" :aria-label="$t('common.close')" @click="onDialogCancel">
          <q-icon name="mdi-close" size="18px" />
        </button>
      </div>

      <!-- Body -->
      <div class="dialog-body">

        <!-- Nom -->
        <q-input
          v-model="form.name"
          :label="$t('world.form.nameLabel')"
          outlined dense dark
          color="primary"
          class="dialog-input"
          :error="!!errors.name"
          :error-message="errors.name"
          autofocus
          @update:model-value="errors.name = ''"
        >
          <template #prepend>
            <q-icon name="mdi-earth" color="primary" size="18px" />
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

        <!-- Cover: uploaded once the world exists (right after creating it) -->
        <div class="cover-group">
          <div class="field-label">{{ $t('world.form.coverLabel') }} <span class="field-hint">{{ $t('world.form.coverHint') }}</span></div>
          <div class="cover-wrapper">
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="World"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>
        </div>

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
          :label="isEdit ? $t('world.form.submitEdit') : $t('world.form.submitCreate')"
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
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { WorldStore } from 'src/stores/world';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import session from 'src/plugin/localStorage';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import { apiErrorMessage } from 'src/plugin/apiError';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

const props = defineProps<{
  onSubmit?: (data: WorldDto) => Promise<void> | void;
  world?: WorldDto | null;
  mode?: 'create' | 'edit';
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const { t } = useI18n();
const worldStore = WorldStore();
const loading = ref(false);
const localSession = ref();
const form = ref<WorldDto>({ name: '', description: '', owner: { id: '' } });
const isEdit = computed(() => props.mode === 'edit' || !!props.world?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);
const errors = ref({ name: '' });
const submitError = ref('');

onMounted(() => {
  localSession.value = session.getUser();
  if (props.world) {
    form.value = {
      id: props.world.id,
      name: props.world.name || '',
      description: props.world.description || '',
      owner: props.world.owner,
      cover: props.world.cover,
      campaigns: props.world.campaigns,
      updatedAt: props.world.updatedAt,
      createdAt: props.world.createdAt,
    } as WorldDto;
  }
});

function validate() {
  errors.value = { name: '' };
  if (!form.value.name?.trim()) errors.value.name = t('world.form.errorName');
  return !errors.value.name;
}

async function submitForm() {
  if (!validate()) return;
  submitError.value = '';
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const worldId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(worldId);
      await worldStore.updateWorld(form.value);
    } else {
      form.value.owner!.id = localSession.value.id;
      const id = await worldStore.createWorld(form.value);
      // The cover needs the world's id: sent right after the creation.
      if (id && mediaUploaderRef.value) {
        await mediaUploaderRef.value.upload(id);
        await worldStore.fetchAll();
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
.world-dialog {
  width: 500px;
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

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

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

  :deep(.q-field--error .q-field__bottom) {
    color: #F87171;
    font-family: 'Inter', sans-serif;
    font-size: 11px;
  }
}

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

.field-hint {
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  opacity: 0.8;
  margin-left: 4px;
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
.world-form {
  display: contents;
}
</style>
