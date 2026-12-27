<template>
  <AuthShell :title="$t('setup.title')" :subtitle="$t('setup.subtitle')" width="480px">
    <div v-if="state === 'checking'" class="auth-banner auth-banner--info">
      <q-spinner size="16px" />
      <span>{{ $t('auth.checkingLink') }}</span>
    </div>

    <!-- The instance already has its administrator: nothing to do here -->
    <template v-else-if="state === 'done'">
      <div class="auth-banner auth-banner--info" role="status">
        <q-icon name="mdi-shield-check-outline" size="18px" />
        <span>{{ $t('setup.alreadyDone') }}</span>
      </div>
      <div class="auth-link">
        <router-link class="seuil-text-btn" :to="{ name: 'login' }">{{ $t('setup.backToLogin') }}</router-link>
      </div>
    </template>

    <q-form v-else class="auth-form" @submit="submit">
      <div v-if="!tokenFromLink" class="auth-banner auth-banner--info">
        <q-icon name="mdi-console-line" size="18px" />
        <span>{{ $t('setup.tokenHelp') }}</span>
      </div>

      <q-input
        v-model="form.token"
        :label="$t('setup.tokenLabel')"
        :hint="$t('setup.tokenHint')"
        color="primary"
        outlined
        autocomplete="off"
        spellcheck="false"
        lazy-rules
        :rules="[(val) => !!val.trim() || t('common.required')]"
        class="q-mb-sm"
      >
        <template #prepend>
          <q-icon name="mdi-key-outline" color="primary" />
        </template>
      </q-input>

      <q-input
        v-model="form.pseudo"
        :label="$t('register.pseudoLabel')"
        color="primary"
        outlined
        autocomplete="username"
        name="username"
        :autofocus="tokenFromLink"
        lazy-rules
        :rules="[(val) => !!val.trim() || t('common.required')]"
      >
        <template #prepend>
          <q-icon name="mdi-account-outline" color="primary" />
        </template>
      </q-input>

      <div class="form-row">
        <q-input
          v-model="form.firstName"
          :label="$t('register.firstNameLabel')"
          color="primary"
          outlined
          autocomplete="given-name"
          lazy-rules
          :rules="[(val) => !!val.trim() || t('common.required')]"
          class="col"
        >
          <template #prepend>
            <q-icon name="mdi-badge-account-outline" color="primary" />
          </template>
        </q-input>

        <q-input
          v-model="form.lastName"
          :label="$t('register.lastNameLabel')"
          color="primary"
          outlined
          autocomplete="family-name"
          lazy-rules
          :rules="[(val) => !!val.trim() || t('common.required')]"
          class="col"
        >
          <template #prepend>
            <q-icon name="mdi-badge-account-horizontal-outline" color="primary" />
          </template>
        </q-input>
      </div>

      <!-- Without an email the administrator could never reset a forgotten password -->
      <q-input
        v-model="form.email"
        :label="$t('register.emailLabel')"
        :hint="$t('setup.emailHint')"
        color="primary"
        outlined
        type="text"
        inputmode="email"
        autocomplete="email"
        name="email"
        lazy-rules
        :rules="[
          (val) => !!val.trim() || t('forgotPassword.emailRequired'),
          (val) => EMAIL_RE.test(val.trim()) || t('forgotPassword.emailInvalid'),
        ]"
        class="q-mb-sm"
      >
        <template #prepend>
          <q-icon name="mdi-email-outline" color="primary" />
        </template>
      </q-input>

      <q-input
        v-model="form.password"
        :label="$t('register.passwordLabel')"
        color="primary"
        outlined
        :type="showPwd ? 'text' : 'password'"
        autocomplete="new-password"
        name="new-password"
        lazy-rules
        :rules="[(val) => isStrongPassword(val) || t('auth.password.notStrong')]"
      >
        <template #prepend>
          <q-icon name="mdi-lock-outline" color="primary" />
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
      <PasswordRules :password="form.password" dark />

      <div v-if="errorMsg" class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ errorMsg }}</span>
      </div>

      <q-btn
        type="submit"
        unelevated rounded no-caps
        :label="$t('setup.submitBtn')"
        class="full-width auth-submit q-mt-sm"
        :loading="loading"
      />
    </q-form>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { isStrongPassword } from 'src/utils/passwordPolicy';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import PasswordRules from 'src/components/form/user/PasswordRules.vue';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const linkToken = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const tokenFromLink = computed(() => !!linkToken.value);
const state = ref<'checking' | 'done' | 'form'>('checking');
const loading = ref(false);
const showPwd = ref(false);
const errorMsg = ref('');
const form = ref({ token: linkToken.value, pseudo: '', firstName: '', lastName: '', email: '', password: '' });

// The link of the logs opened in a tab already on this page: only the address changes.
watch(linkToken, (token) => { if (token) form.value.token = token; });

/** True while the instance has no account yet. */
async function setupNeeded(): Promise<boolean> {
  try {
    const { data } = await api.get<{ needed: boolean }>('auth/bootstrap/status');
    return data.needed;
  } catch {
    // Server unreachable: keep the form, the submit shows the real error.
    return true;
  }
}

onMounted(async () => {
  state.value = (await setupNeeded()) ? 'form' : 'done';
});

async function submit() {
  loading.value = true;
  errorMsg.value = '';
  const pseudo = form.value.pseudo.trim();
  try {
    await api.post('auth/bootstrap', {
      token: form.value.token.trim(),
      pseudo,
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim(),
      email: form.value.email.trim(),
      password: form.value.password,
    });
    notify.doneNotify(t('setup.successMsg'));
    await router.push({ name: 'login', query: { pseudo } });
  } catch (e: unknown) {
    const message = apiErrorMessage(e);
    // Someone else finished the setup meanwhile: say so instead of a raw error.
    if (!(await setupNeeded())) state.value = 'done';
    else errorMsg.value = message;
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}

@media (max-width: 599px) {
  .form-row {
    flex-direction: column;
    gap: 4px;
  }
}
</style>
