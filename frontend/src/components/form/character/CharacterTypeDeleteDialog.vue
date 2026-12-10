<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="confirm-dialog" role="alertdialog" :aria-label="t('characterTypes.deleteTitle')">
      <div class="confirm-header">
        <q-icon name="mdi-alert-outline" size="22px" class="confirm-icon" />
        <h2 class="confirm-title">{{ t('characterTypes.deleteTitle') }}</h2>
      </div>
      <p class="confirm-message">{{ t('characterTypes.replaceMsg', { name: type.name, n: type.characterCount ?? 0 }, type.characterCount ?? 0) }}</p>
      <q-select
        v-if="others.length"
        v-model="replacementId"
        :options="options"
        :label="t('characterTypes.replaceLabel')"
        outlined dense dark
        color="primary"
        emit-value map-options
        autofocus
      />
      <p v-else class="confirm-none" role="alert">{{ t('characterTypes.replaceNone') }}</p>
      <div class="confirm-actions">
        <button type="button" class="btn-cancel" @click="onDialogCancel">{{ t('common.cancel') }}</button>
        <q-btn
          no-caps unelevated rounded
          color="negative"
          :label="t('characterTypes.replaceBtn')"
          :disable="!replacementId"
          @click="onDialogOK(replacementId)"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';

/** Deleting a used type: its characters move to the type picked here (nothing is lost). */
const props = defineProps<{ type: CharacterTypeDto; others: CharacterTypeDto[] }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();

const options = computed(() => props.others.map((o) => ({ label: o.name ?? '', value: o.id })));
const replacementId = ref<string | null>(props.others[0]?.id ?? null);
</script>

<style scoped>
.confirm-dialog {
  width: 420px;
  max-width: 94vw;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(248, 113, 113, 0.30);
  border-radius: 16px;
  color: #EEF2FF;
}
.confirm-header { display: flex; align-items: center; gap: 10px; }
.confirm-icon { color: #F87171; }
.confirm-title { margin: 0; font-family: 'Gloock', serif; font-size: 1.1rem; font-weight: 400; }
.confirm-message, .confirm-none { margin: 0; font-size: 13.5px; line-height: 1.45; color: rgba(224, 231, 255, 0.9); }
.confirm-none { color: #FECACA; }
.confirm-actions { display: flex; justify-content: flex-end; align-items: center; gap: 10px; }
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
