<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="rename-dialog" role="dialog" :aria-label="t('characterTypes.renameTitle')">
      <h2 class="rename-title">{{ t('characterTypes.renameTitle') }}</h2>
      <q-form class="rename-form" @submit="submit">
        <q-input
          v-model="name"
          :label="t('characterTypes.renameInput')"
          outlined dense dark autofocus
          color="primary"
          maxlength="50"
        />
        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
        <div class="rename-actions">
          <button type="button" class="btn-cancel" :disabled="saving" @click="onDialogCancel">{{ t('common.cancel') }}</button>
          <q-btn
            type="submit"
            no-caps unelevated rounded
            color="primary"
            :label="t('characterTypes.renameBtn')"
            :loading="saving"
            :disable="!name.trim()"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { apiErrorMessage } from 'src/plugin/apiError';

/** Renames one of the user's character types; a refusal is shown here and the name kept. */
const props = defineProps<{ typeId: string; currentName: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const store = CharacterTypeStore();

const name = ref(props.currentName);
const error = ref('');
const saving = ref(false);

async function submit() {
  const next = name.value.trim();
  if (next === props.currentName) { onDialogCancel(); return; }
  error.value = '';
  saving.value = true;
  try {
    await store.renameType(props.typeId, next);
    onDialogOK();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.rename-dialog {
  width: 380px;
  max-width: 94vw;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(167, 139, 250, 0.25);
  border-radius: 16px;
  color: #EEF2FF;
}
.rename-title { margin: 0; font-family: 'Gloock', serif; font-size: 1.1rem; font-weight: 400; }
.rename-form { display: flex; flex-direction: column; gap: 12px; }
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
}
.rename-actions { display: flex; justify-content: flex-end; align-items: center; gap: 10px; }
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(199, 210, 254, 0.8);
  padding: 6px 12px;
  border-radius: 6px;
}
.btn-cancel:hover { color: #EEF2FF; background: rgba(99, 102, 241, 0.12); }
</style>
