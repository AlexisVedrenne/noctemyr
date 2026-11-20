<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="confirm-dialog" role="alertdialog" :aria-label="title">
      <div class="confirm-header">
        <q-icon name="mdi-alert-outline" size="22px" class="confirm-icon" />
        <h2 class="confirm-title">{{ title }}</h2>
      </div>

      <p class="confirm-message">{{ message }}</p>

      <div v-if="consequences.length" class="confirm-consequences">
        <p class="confirm-also">{{ $t('common.deleteAlso') }}</p>
        <ul>
          <li v-for="c in consequences" :key="c">{{ c }}</li>
        </ul>
      </div>

      <!-- Typing the name: only for deletions that take a lot with them -->
      <q-input
        v-if="confirmName"
        v-model="typed"
        :label="$t('common.typeToConfirm', { name: confirmName })"
        stack-label
        outlined dense dark
        color="negative"
        autofocus
        class="confirm-input"
        @keyup.enter="canConfirm && onDialogOK()"
      />

      <div class="confirm-actions">
        <button type="button" class="btn-cancel" @click="onDialogCancel">{{ $t('common.cancel') }}</button>
        <q-btn
          no-caps unelevated rounded
          color="negative"
          :label="confirmLabel"
          :disable="!canConfirm"
          @click="onDialogOK()"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';

const props = withDefaults(defineProps<{
  title: string;
  message: string;
  confirmLabel: string;
  consequences?: string[];
  /** When set, the button stays disabled until this exact text is typed. */
  confirmName?: string;
}>(), { consequences: () => [], confirmName: '' });

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const typed = ref('');
const canConfirm = computed(() => !props.confirmName || typed.value.trim() === props.confirmName.trim());
</script>

<style scoped>
.confirm-dialog {
  width: 440px;
  max-width: 94vw;
  background: rgba(20, 17, 56, 0.94);
  border: 1px solid rgba(248, 113, 113, 0.35);
  border-radius: 18px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  padding: 22px 22px 18px;
  color: #EEF2FF;
}

.confirm-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.confirm-icon {
  color: #FCA5A5;
}

.confirm-title {
  font-family: 'Gloock', serif;
  font-size: 1.15rem;
  font-weight: 400;
  margin: 0;
  line-height: 1.2;
}

.confirm-message {
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.5;
  color: #E0E7FF;
}

.confirm-consequences {
  background: rgba(239, 68, 68, 0.10);
  border: 1px solid rgba(248, 113, 113, 0.30);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #FECACA;
}

.confirm-also {
  margin: 0 0 4px;
  font-weight: 600;
}

.confirm-consequences ul {
  margin: 0;
  padding-left: 18px;
}

.confirm-input {
  margin-bottom: 12px;
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}

.btn-cancel {
  background: none;
  border: 0;
  color: #C7D2FE;
  font-size: 13px;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 8px;
}

.btn-cancel:hover,
.btn-cancel:focus-visible {
  background: rgba(255, 255, 255, 0.08);
}
</style>
