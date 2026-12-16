<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('characterTypes.renameTitle')" icon="mdi-pencil-outline" :title-id="titleId" @close="onDialogCancel" />
      <q-form class="seuil-dialog-form" @submit="submit">
        <div class="seuil-dialog-body">
          <q-input
            v-model="name"
            :label="t('characterTypes.renameInput')"
            outlined dense stack-label autofocus
            maxlength="50"
          />
          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="onDialogCancel" />
          <q-btn
            unelevated no-caps type="submit"
            class="seuil-dialog-ok"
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
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Renames one of the user's character types; a refusal is shown here and the name kept. */
const props = defineProps<{ typeId: string; currentName: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const titleId = `ctr-${Math.random().toString(36).slice(2, 8)}`;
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
