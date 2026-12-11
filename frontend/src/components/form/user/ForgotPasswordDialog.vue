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
          dark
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
            <q-icon name="mdi-email-outline" />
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
            unelevated
            color="primary"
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
/* "Le Seuil": a night card with a golden line, like the door it opens from. */
.forgot-dialog {
  background: var(--night-1, #0A1630);
  border: 1px solid var(--line, rgba(253, 200, 0, 0.18));
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
  padding: 32px 24px 24px;
  width: 400px;
  max-width: 96vw;
  color: var(--ink, #F3F5FA);
}

@media (max-width: 599px) {
  .forgot-dialog {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    border-radius: 0;
    border: 0;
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
  color: var(--gold, #FDC800);
  margin-bottom: 16px;
}

.forgot-title {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 400;
  color: var(--ink, #F3F5FA);
  line-height: 1.2;
  margin: 0 0 8px;
}

.forgot-subtitle {
  font-size: 0.875rem;
  color: var(--ink-muted, #AEB9D3);
  line-height: 1.5;
  margin: 0;
  max-width: 300px;
}

.forgot-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.forgot-form :deep(.q-field__control) { background: var(--night-0, #04080F); }
.forgot-form :deep(.q-field__prepend .q-icon) { color: var(--gold, #FDC800); }

.forgot-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 4px;
  background: rgba(220, 38, 38, 0.15);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #FCA5A5;
  font-size: 0.875rem;
  line-height: 1.4;
}

.forgot-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
}

.btn-cancel { color: var(--ink-muted, #AEB9D3); min-height: 44px; }
.btn-send { min-height: 44px; }

@media (max-width: 599px) {
  .forgot-actions {
    flex-direction: column-reverse;
    gap: 8px;
  }

  .forgot-actions .btn-send,
  .forgot-actions .btn-cancel {
    width: 100%;
    justify-content: center;
  }
}
</style>
