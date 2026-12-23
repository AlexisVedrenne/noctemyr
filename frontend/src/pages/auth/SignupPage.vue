<template>
  <AuthShell :title="$t('signup.title')" :subtitle="sentTo || signupOpen === false ? '' : $t('signup.subtitle')">
    <div v-if="signupOpen === null" class="auth-banner auth-banner--info">
      <q-spinner size="16px" />
      <span>{{ $t('signup.checking') }}</span>
    </div>

    <!-- Turned off, or no mail server: accounts come from invitations -->
    <template v-else-if="!signupOpen">
      <div class="auth-banner auth-banner--info">
        <q-icon name="mdi-email-lock-outline" size="18px" />
        <span>{{ $t('signup.closed') }}</span>
      </div>
      <div class="auth-link">
        <router-link class="seuil-text-btn" :to="loginTo">{{ $t('register.backToLogin') }}</router-link>
      </div>
    </template>

    <!-- The mail is on its way. Never says whether the address already has an account: the mail does. -->
    <div v-else-if="sentTo" ref="sentPanel" class="signup-sent" role="status" tabindex="-1">
      <q-icon name="mdi-email-fast-outline" size="40px" class="signup-sent-icon" />
      <p class="signup-sent-to">
        <i18n-t keypath="signup.sent" scope="global">
          <template #email><strong>{{ sentTo }}</strong></template>
        </i18n-t>
      </p>
      <p class="signup-sent-hint">{{ $t('signup.sentHint') }}</p>
      <div class="auth-link">
        <button type="button" class="seuil-text-btn signup-again" @click="changeAddress">{{ $t('signup.changeAddress') }}</button>
        <router-link class="seuil-text-btn" :to="loginTo">{{ $t('register.backToLogin') }}</router-link>
      </div>
    </div>

    <q-form v-else class="auth-form" @submit="submit">
      <div v-if="campaignToken" class="auth-banner auth-banner--info q-mb-sm">
        <q-icon name="mdi-dice-d20-outline" size="18px" />
        <span>{{ $t('signup.forCampaign') }}</span>
      </div>
      <q-input
        v-model="email"
        :label="$t('register.emailLabel')"
        :hint="$t('signup.emailHint')"
        outlined
        type="text"
        inputmode="email"
        autocomplete="email"
        name="email"
        autofocus
        lazy-rules
        :rules="[
          (val) => !!val?.trim() || t('forgotPassword.emailRequired'),
          (val) => EMAIL_RE.test(val.trim()) || t('forgotPassword.emailInvalid'),
        ]"
      >
        <template #prepend><q-icon name="mdi-email-outline" /></template>
      </q-input>

      <div v-if="errorMsg" class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ errorMsg }}</span>
      </div>

      <q-btn type="submit" unelevated rounded no-caps class="full-width auth-submit q-mt-md" :label="$t('signup.submitBtn')" :loading="loading" />
      <div class="auth-link">
        {{ $t('register.alreadyAccount') }}
        <router-link class="seuil-text-btn" :to="loginTo">{{ $t('register.loginLink') }}</router-link>
      </div>
    </q-form>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';
import { campaignJoinPath } from 'src/utils/campaignJoinPath';
import { useSignupOpen } from 'src/composables/auth/useSignupOpen';
import AuthShell from 'src/components/graphic/AuthShell.vue';

/** Open registration, first step: the address. The link received by mail opens the sign-up form (RegisterPage). */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const { t } = useI18n();
const route = useRoute();
const { signupOpen } = useSignupOpen();

const email = ref('');
const sentTo = ref('');
const loading = ref(false);
const errorMsg = ref('');
const sentPanel = ref<HTMLElement | null>(null);

// Came from a campaign invitation: it follows them through the mail, and back to the sign-in page.
const campaignToken = computed(() => (typeof route.query.campaign === 'string' ? route.query.campaign : ''));
const loginTo = computed(() => ({
  name: 'login',
  query: campaignToken.value ? { redirect: campaignJoinPath(campaignToken.value) } : {},
}));

async function submit() {
  loading.value = true;
  errorMsg.value = '';
  const address = email.value.trim();
  try {
    await api.post('auth/signup', { email: address, ...(campaignToken.value ? { campaignToken: campaignToken.value } : {}) });
    sentTo.value = address;
    await nextTick();
    sentPanel.value?.focus();
  } catch (e: unknown) {
    const status = axios.isAxiosError(e) ? e.response?.status : undefined;
    if (status === 403) signupOpen.value = false;
    else errorMsg.value = status === 429 ? t('signup.tooMany') : apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}

function changeAddress() {
  sentTo.value = '';
}
</script>

<style scoped>
.signup-sent { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; outline: none; }
.signup-sent-icon { color: var(--gold); }
.signup-sent-to { margin: 0; color: var(--ink); line-height: 1.5; overflow-wrap: anywhere; }
.signup-sent-hint { margin: 0; font-size: 0.8125rem; line-height: 1.5; color: var(--ink-muted); }
.signup-again { padding: 0; border: 0; background: none; cursor: pointer; min-height: 32px; }
</style>
