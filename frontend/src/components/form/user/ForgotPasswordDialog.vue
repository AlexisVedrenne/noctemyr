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
          type="text"
          inputmode="email"
          autocomplete="email"
          name="email"
          autofocus
          :rules="[
            (val) => !!val || $t('forgotPassword.emailRequired'),
            (val) => EMAIL_RE.test(val) || $t('forgotPassword.emailInvalid'),
          ]"
          class="q-mb-sm"
        >
          <template #prepend>
            <q-icon name="mdi-email-outline" color="primary" />
          </template>
        </q-input>

        <div v-if="errorMsg" class="forgot-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ errorMsg }}</span>
        </div>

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
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';

const $q = useQuasar();
const { t } = useI18n();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const email = ref('');
const loading = ref(false);
const errorMsg = ref('');

async function submit() {
  loading.value = true;
  errorMsg.value = '';
  try {
    await api.post('auth/forgot-password', { email: email.value.trim() });
    notify.doneNotify(t('forgotPassword.successMsg'));
    onDialogOK();
  } catch (error: unknown) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    errorMsg.value = status === 429 ? t('errors.tooManyRequests')
      : status === undefined ? t('errors.network')
      : t('errors.http', { status });
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
/* Same light card as the login page it opens from. */
.forgot-dialog {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(20px) saturate(1.6);
  -webkit-backdrop-filter: blur(20px) saturate(1.6);
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 20px;
  box-shadow: 0 24px 64px rgba(30, 27, 75, 0.35);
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
  color: #4F46E5;
  margin-bottom: 12px;
}

.forgot-title {
  font-family: 'Gloock', serif;
  font-size: 1.2rem;
  font-weight: 400;
  color: #1E1B4B;
  letter-spacing: 0.02em;
  margin: 0 0 6px;
}

.forgot-subtitle {
  font-size: 13px;
  color: #4B5563;
  line-height: 1.5;
  margin: 0;
  max-width: 280px;
}

.forgot-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.forgot-form :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.70);
  border-radius: 10px;
}

.forgot-form :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(99, 102, 241, 0.25);
  border-radius: 10px;
}

.forgot-form :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: #6366F1;
  border-radius: 10px;
}

.forgot-form :deep(.q-field__label) {
  color: #4B5563;
}

.forgot-form :deep(.q-field__native) {
  color: #1E1B4B;
  font-family: 'Inter', sans-serif;
}

.forgot-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #FEF2F2;
  border: 1px solid #FECACA;
  color: #B91C1C;
  font-size: 13px;
  line-height: 1.4;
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
  color: #4B5563 !important;
  font-size: 13px !important;
}

.btn-cancel:hover {
  color: #1E1B4B !important;
  background: rgba(99, 102, 241, 0.08) !important;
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
