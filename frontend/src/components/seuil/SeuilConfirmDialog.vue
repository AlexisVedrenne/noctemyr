<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow seuil-confirm" :class="{ 'seuil-confirm--danger': danger }" role="alertdialog" :aria-labelledby="titleId" :aria-describedby="messageId">
      <SeuilDialogHead :title="title" :title-id="titleId" :icon="icon" @close="onDialogCancel" />
      <div class="seuil-dialog-body">
        <p :id="messageId" class="seuil-confirm-message">{{ message }}</p>
      </div>
      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="cancelLabel || $t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          no-caps unelevated autofocus
          :class="danger ? 'seuil-dialog-danger' : 'seuil-dialog-ok'"
          :label="confirmLabel"
          @click="onDialogOK()"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useDialogPluginComponent } from 'quasar';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/**
 * Yes / no question on the "Le Seuil" window base. Open it with `useSeuilConfirm()`.
 * `danger` = red button (something is lost); otherwise the gold one.
 */
withDefaults(defineProps<{
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  icon?: string;
}>(), { cancelLabel: '', danger: false, icon: 'mdi-help-circle-outline' });

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const uid = Math.random().toString(36).slice(2, 8);
const titleId = `confirm-t-${uid}`;
const messageId = `confirm-m-${uid}`;
</script>

<style scoped>
.seuil-confirm-message { margin: 0; line-height: 1.6; white-space: pre-line; }
.seuil-confirm--danger :deep(.head-icon) { color: #F87171; }
</style>
