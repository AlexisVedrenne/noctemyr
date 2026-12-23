<template>
  <AuthShell :title="$t('register.title')" :subtitle="$t('register.subtitle')" width="480px">
    <div v-if="state === 'checking'" class="auth-banner auth-banner--info">
      <q-spinner size="16px" />
      <span>{{ $t('auth.checkingLink') }}</span>
    </div>

    <!-- Invalid / expired link: say it, and leave a way out -->
    <template v-else-if="state === 'invalid'">
      <div class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ $t('register.invalidToken') }} {{ signupOpen ? '' : $t('register.invalidHelp') }}</span>
      </div>
      <div class="auth-link">
        <router-link v-if="signupOpen" class="seuil-text-btn" :to="{ name: 'signup', query: campaign ? { campaign } : {} }">{{ $t('register.askNewLink') }}</router-link>
        <router-link class="seuil-text-btn" :to="{ name: 'login' }">{{ $t('register.backToLogin') }}</router-link>
      </div>
    </template>

    <!-- Already signed in on this browser -->
    <template v-else-if="loggedInAs">
      <div class="auth-banner auth-banner--info">
        <q-icon name="mdi-account-alert-outline" size="18px" />
        <span>{{ $t('register.loggedInAs', { pseudo: loggedInAs }) }}</span>
      </div>
      <q-btn unelevated rounded no-caps class="full-width auth-submit q-mt-sm" :label="$t('register.logoutBtn')" @click="signOut" />
    </template>

    <q-form v-else class="auth-form" @submit="submit">
      <q-input
        v-model="form.pseudo"
        :label="$t('register.pseudoLabel')"
        color="primary"
        outlined
        autocomplete="username"
        name="username"
        autofocus
        lazy-rules
        :rules="[(val) => !!val || t('common.required')]"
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
          :rules="[(val) => !!val || t('common.required')]"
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
          :rules="[(val) => !!val || t('common.required')]"
          class="col"
        >
          <template #prepend>
            <q-icon name="mdi-badge-account-horizontal-outline" color="primary" />
          </template>
        </q-input>
      </div>

      <!-- Only when the invitation has no email: without one the password could never be reset -->
      <q-input
        v-if="needsEmail"
        v-model="form.email"
        :label="$t('register.emailLabel')"
        :hint="$t('register.emailHint')"
        color="primary"
        outlined
        type="text"
        inputmode="email"
        autocomplete="email"
        name="email"
        lazy-rules
        :rules="[
          (val) => !!val || t('forgotPassword.emailRequired'),
          (val) => EMAIL_RE.test(val) || t('forgotPassword.emailInvalid'),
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
        :label="$t('register.submitBtn')"
        class="full-width auth-submit q-mt-sm"
        :loading="loading"
      />

      <div class="auth-link">
        {{ $t('register.alreadyAccount') }}
        <router-link class="seuil-text-btn" :to="{ name: 'login' }">{{ $t('register.loginLink') }}</router-link>
      </div>
    </q-form>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import session from 'src/plugin/localStorage';
import { apiErrorMessage } from 'src/plugin/apiError';
import { campaignJoinPath } from 'src/utils/campaignJoinPath';
import { useSignupOpen } from 'src/composables/auth/useSignupOpen';
import { isStrongPassword } from 'src/utils/passwordPolicy';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import PasswordRules from 'src/components/form/user/PasswordRules.vue';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const state = ref<'checking' | 'invalid' | 'form'>('checking');
const needsEmail = ref(false);
const loggedInAs = ref<string | null>(session.getSession()?.user.pseudo ?? null);
const loading = ref(false);
const showPwd = ref(false);
const errorMsg = ref('');
const form = ref({ pseudo: '', firstName: '', lastName: '', email: '', password: '' });

const { signupOpen } = useSignupOpen();
// Open registration started from a campaign invitation: joined right after the first sign-in.
const campaign = computed(() => (typeof route.query.campaign === 'string' ? route.query.campaign : ''));

const token = () => (route.query.token as string | undefined) ?? '';

/** Asks the server whether the link can still be used (before the user fills anything). */
async function checkLink(): Promise<boolean> {
  if (!token()) return false;
  try {
    const { data } = await api.get<{ valid: boolean; hasEmail: boolean }>('auth/invitation/check', { params: { token: token() } });
    needsEmail.value = data.valid && !data.hasEmail;
    return data.valid;
  } catch {
    // Server unreachable: let the form show the real error on submit.
    return true;
  }
}

watch(() => route.query.token, async () => {
  state.value = 'checking';
  state.value = (await checkLink()) ? 'form' : 'invalid';
}, { immediate: true });

function signOut() {
  session.destroySession();
  loggedInAs.value = null;
}

async function submit() {
  loading.value = true;
  errorMsg.value = '';
  try {
    await api.post('auth/register/invitation', {
      pseudo: form.value.pseudo.trim(),
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim(),
      password: form.value.password,
      token: token(),
      ...(needsEmail.value ? { email: form.value.email.trim() } : {}),
    });
    notify.doneNotify(t('register.successMsg'));
    await router.push({ name: 'login', query: {
      pseudo: form.value.pseudo.trim(),
      ...(campaign.value ? { redirect: campaignJoinPath(campaign.value) } : {}),
    } });
  } catch (e: unknown) {
    const message = apiErrorMessage(e);
    // The link may have expired or been used meanwhile: ask the server instead of parsing its message.
    if (!(await checkLink())) state.value = 'invalid';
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
