<template>
  <AuthShell :title="$t('resetPassword.title')" :subtitle="state === 'form' ? $t('resetPassword.subtitle') : ''">
    <div v-if="state === 'checking'" class="auth-banner auth-banner--info">
      <q-spinner size="16px" />
      <span>{{ $t('auth.checkingLink') }}</span>
    </div>

    <!-- Invalid / expired / used link: no form, a way to get a new one -->
    <template v-else-if="state === 'invalid'">
      <div class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ $t('resetPassword.invalidToken') }}</span>
      </div>
      <q-btn
        unelevated rounded no-caps
        class="full-width auth-submit q-mt-sm"
        :label="$t('resetPassword.requestNewLink')"
        @click="requestNewLink"
      />
      <div class="auth-link">
        <router-link class="seuil-text-btn" :to="{ name: 'login' }">{{ $t('resetPassword.backToLogin') }}</router-link>
      </div>
    </template>

    <q-form v-else class="auth-form" @submit="submit">
      <q-input
        v-model="newPassword"
        :label="$t('resetPassword.passwordLabel')"
        color="primary"
        outlined
        :type="showPwd ? 'text' : 'password'"
        autocomplete="new-password"
        name="new-password"
        autofocus
        lazy-rules
        :rules="[(val) => isStrongPassword(val) || t('auth.password.notStrong')]"
      >
        <template #prepend>
          <q-icon name="mdi-lock-reset" color="primary" />
        </template>
        <template #append>
          <q-btn
            flat round dense color="primary"
            :icon="showPwd ? 'mdi-eye-outline' : 'mdi-eye-off-outline'"
            :aria-label="showPwd ? $t('login.hidePassword') : $t('login.showPassword')"
            :aria-pressed="showPwd"
            @click="showPwd = !showPwd"
          >
            <q-tooltip>{{ showPwd ? $t('login.hidePassword') : $t('login.showPassword') }}</q-tooltip>
          </q-btn>
        </template>
      </q-input>
      <PasswordRules :password="newPassword" dark />

      <div v-if="errorMsg" class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ errorMsg }}</span>
      </div>

      <q-btn
        type="submit"
        unelevated rounded no-caps
        :label="$t('resetPassword.submitBtn')"
        class="full-width auth-submit q-mt-sm"
        :loading="loading"
      />

      <div class="auth-link">
        <router-link class="seuil-text-btn" :to="{ name: 'login' }">{{ $t('resetPassword.backToLogin') }}</router-link>
      </div>
    </q-form>
  </AuthShell>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useRoute, useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { isStrongPassword } from 'src/utils/passwordPolicy';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import PasswordRules from 'src/components/form/user/PasswordRules.vue';
import ForgotPasswordDialog from 'src/components/form/user/ForgotPasswordDialog.vue';

const { t } = useI18n();
const q = useQuasar();
const route = useRoute();
const router = useRouter();

const state = ref<'checking' | 'invalid' | 'form'>('checking');
const newPassword = ref('');
const loading = ref(false);
const showPwd = ref(false);
const errorMsg = ref('');

const token = () => (route.query.token as string | undefined) ?? '';

async function checkLink(): Promise<boolean> {
  if (!token()) return false;
  try {
    const { data } = await api.get<{ valid: boolean }>('auth/reset-password/check', { params: { token: token() } });
    return data.valid;
  } catch {
    return true;
  }
}

watch(() => route.query.token, async () => {
  state.value = 'checking';
  state.value = (await checkLink()) ? 'form' : 'invalid';
}, { immediate: true });

function requestNewLink() {
  q.dialog({ component: ForgotPasswordDialog });
}

async function submit() {
  loading.value = true;
  errorMsg.value = '';
  try {
    await api.post('auth/reset-password', { token: token(), newPassword: newPassword.value });
    notify.doneNotify(t('resetPassword.successMsg'));
    await router.push({ name: 'login' });
  } catch (e: unknown) {
    const message = apiErrorMessage(e);
    if (!(await checkLink())) state.value = 'invalid';
    else errorMsg.value = message;
  } finally {
    loading.value = false;
  }
}
</script>
