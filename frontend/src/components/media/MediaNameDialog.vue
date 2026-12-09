<template>
  <q-dialog v-model="open">
    <div class="mini-dialog">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon :name="icon" size="14px" />
        </div>
        <div class="header-title">{{ title }}</div>
        <button type="button" class="header-close" :aria-label="$t('common.close')" @click="open = false">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <q-form @submit="emit('submit')">
        <div class="dialog-body">
          <q-input
            v-model="name"
            :label="label"
            outlined dense dark color="primary"
            class="dialog-input"
            maxlength="100"
            autofocus
          />
          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn-cancel" :disabled="loading" @click="open = false">
            {{ $t('media.explorer.cancel') }}
          </button>
          <q-btn type="submit" :label="submitLabel" no-caps :loading="loading" :disable="!name.trim()" class="btn-submit" />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/** One-field dialog of the media explorer: create a folder, rename a folder. */
defineProps<{
  title: string;
  icon: string;
  label: string;
  submitLabel: string;
  loading: boolean;
  /** Failure of the last submit, shown in the dialog (the name is kept). */
  error?: string;
}>();
const open = defineModel<boolean>('open', { required: true });
const name = defineModel<string>('name', { required: true });
const emit = defineEmits<{ submit: [] }>();

const { t: $t } = useI18n();
</script>

<style scoped lang="scss">
@use './media-ui';

/* ─── Mini dialog (rename / create) ─────────────────── */
.mini-dialog {
  width: 340px;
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
  padding: 14px 16px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.header-icon {
  width: 26px;
  height: 26px;
  border-radius: 7px;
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
  font-size: 0.95rem;
  color: #EEF2FF;
}
.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(165, 180, 252, 0.40);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.header-close:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }
.dialog-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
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
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
}
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.55);
  padding: 6px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover:not([disabled]) { color: rgba(165, 180, 252, 0.90); background: rgba(255,255,255,0.05); }
.btn-cancel[disabled] { opacity: 0.4; cursor: not-allowed; }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 5px 18px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}
</style>
