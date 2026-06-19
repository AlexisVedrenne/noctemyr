<template>
  <q-dialog ref="dialogRef" :maximized="$q.screen.xs" @hide="onDialogHide">
    <div class="forgot-dialog">
      <div class="forgot-header">
        <q-icon name="mdi-lock-reset" size="32px" class="forgot-icon" />
        <h6 class="forgot-title">{{ $t('forgotPassword.title') }}</h6>
        <p class="forgot-subtitle">{{ $t('forgotPassword.subtitle') }}</p>
      </div>

      <q-form @submit="submit" class="forgot-form">
        <q-input
          v-model="email"
          :label="$t('forgotPassword.emailLabel')"
          outlined
          color="primary"
          type="email"
          dark
          :rules="[(val) => !!val || $t('forgotPassword.emailRequired')]"
          class="q-mb-sm"
        >
          <template #prepend>
            <q-icon name="mdi-email-outline" color="primary" />
          </template>
        </q-input>

        <div class="forgot-actions">
          <q-btn flat :label="$t('common.cancel')" no-caps class="btn-cancel" @click="onDialogCancel" />
          <q-btn
            :label="$t('forgotPassword.sendBtn')"
            no-caps
            rounded
            unelevated
            type="submit"
            :loading="loading"
            class="btn-send"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent, useQuasar } from 'quasar';

const $q = useQuasar();
const { t } = useI18n();
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const email = ref('');
const loading = ref(false);

async function submit() {
  loading.value = true;
  try {
    await api.post('auth/forgot-password', { email: email.value });
    notify.doneNotify(t('forgotPassword.successMsg'));
    onDialogOK();
  } catch {
    notify.errorNotify(t('common.errorOccurred'));
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.forgot-dialog {
  background: rgba(20, 17, 56, 0.80);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.20);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.40),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  padding: 32px 28px 24px;
  width: 400px;
  max-width: 96vw;
}

@media (max-width: 599px) {
  .forgot-dialog {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    border-radius: 0;
    padding: 48px 24px 32px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    box-shadow: none;
  }
}

.forgot-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 24px;
}

.forgot-icon {
  color: #818CF8;
  margin-bottom: 12px;
  filter: drop-shadow(0 0 12px rgba(99, 102, 241, 0.50));
}

.forgot-title {
  font-family: 'Gloock', serif;
  font-size: 1.2rem;
  font-weight: 400;
  color: #EEF2FF;
  letter-spacing: 0.02em;
  margin: 0 0 6px;
}

.forgot-subtitle {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.75);
  line-height: 1.5;
  margin: 0;
  max-width: 280px;
}

.forgot-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* Input dark dans le dialog */
.forgot-form :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.06);
  border-radius: 10px;
}

.forgot-form :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(167, 139, 250, 0.25);
  border-radius: 10px;
}

.forgot-form :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: #818CF8;
  border-radius: 10px;
}

.forgot-form :deep(.q-field__label) {
  color: rgba(165, 180, 252, 0.70);
}

.forgot-form :deep(.q-field__native) {
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.forgot-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

@media (max-width: 599px) {
  .forgot-actions {
    flex-direction: column-reverse;
    gap: 10px;
    margin-top: 16px;
  }

  .forgot-actions .btn-send,
  .forgot-actions .btn-cancel {
    width: 100%;
    justify-content: center;
    min-height: 44px;
  }
}

.btn-cancel {
  color: rgba(165, 180, 252, 0.60) !important;
  font-size: 13px !important;
}

.btn-cancel:hover {
  color: rgba(165, 180, 252, 0.90) !important;
  background: rgba(255, 255, 255, 0.06) !important;
}

.btn-send {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  transition: all 180ms ease !important;
}

.btn-send:hover {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}
</style>
