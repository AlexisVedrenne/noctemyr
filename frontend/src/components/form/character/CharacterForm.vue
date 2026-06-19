<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="char-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-plus" size="16px" />
        </div>
        <div class="header-title">{{ t('character.form.title') }}</div>
        <button class="header-close" @click="onDialogCancel">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </div>

      <q-form @submit="submitForm">
        <div class="dialog-body">
          <q-input
            v-model="form.name"
            :label="t('character.form.nameInput')"
            outlined dense dark color="primary"
            class="dialog-input"
            :rules="[(val) => !!val || t('character.form.nameRequired')]"
          >
            <template #prepend>
              <q-icon name="mdi-account-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <q-select
            v-model="form.typeId"
            :options="typeOptions"
            :label="t('character.form.typeInput')"
            outlined dense dark color="primary"
            emit-value map-options
            class="dialog-input"
            :rules="[(val) => !!val || t('character.form.typeRequired')]"
          >
            <template #prepend>
              <q-icon name="mdi-shape-outline" color="primary" size="18px" />
            </template>
          </q-select>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" :disabled="loading" @click="onDialogCancel">
            {{ t('common.cancel') }}
          </button>
          <q-btn
            type="submit"
            :label="t('character.form.submitBtn')"
            no-caps
            :loading="loading"
            class="btn-submit"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';

const { t } = useI18n();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const characterTypeStore = CharacterTypeStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const loading = ref(false);

const form = ref({ name: '', typeId: '' as string | null, mediaFileId: null as string | null });

const typeOptions = computed(() =>
  characterTypeStore.getCharacterTypes.map((ct) => ({ label: ct.name, value: ct.id })),
);

async function submitForm() {
  try {
    loading.value = true;
    const payload = {
      name: form.value.name,
      type: { id: form.value.typeId },
      mediaFileId: null,
      campaign: { id: campaignStore.currentCampaignId as string },
      inventory: '',
      tokens: [],
    } as unknown as CharacterDto;
    await characterStore.createCharacter(payload, campaignStore.currentCampaignId as string);
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.char-dialog {
  width: 440px;
  max-width: 96vw;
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
}

.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.header-close:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
}

.dialog-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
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
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover:not([disabled]) {
  color: rgba(165, 180, 252, 0.90);
  background: rgba(255, 255, 255, 0.05);
}
.btn-cancel[disabled] { opacity: 0.4; cursor: not-allowed; }

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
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
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-select__dropdown-icon) { color: rgba(165, 180, 252, 0.45); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}
</style>
