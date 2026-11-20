<template>
  <q-page class="login-page">
    <!-- Background CSS — plus de dépendance image -->
    <div class="login-bg" />

    <!-- Card centrée -->
    <div class="absolute-full flex flex-center login-wrapper" style="z-index: 1">
      <div class="login-card">
        <LogoView />

        <p class="login-title">{{ $t('login.subtitle') }}</p>

          <q-form class="login-form" @submit="submit">
            <q-input
              v-model="login.pseudo"
              :label="$t('login.pseudoLabel')"
              color="primary"
              outlined
              autocomplete="username"
              name="username"
              ref="pseudoInput"
              class="q-mb-sm"
              :rules="[(val) => !!val || $t('common.required')]"
            >
              <template v-slot:prepend>
                <q-icon name="mdi-account-outline" color="primary" />
              </template>
            </q-input>

            <q-input
              v-model="login.password"
              :type="isPwd ? 'password' : 'text'"
              :label="$t('login.passwordLabel')"
              color="primary"
              outlined
              autocomplete="current-password"
              name="password"
              ref="passwordInput"
              :rules="[(val) => !!val || $t('common.required')]"
            >
              <template v-slot:prepend>
                <q-icon name="mdi-lock-outline" color="primary" />
              </template>
              <template v-slot:append>
                <q-btn
                  flat
                  round
                  dense
                  color="primary"
                  :icon="isPwd ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
                  :aria-label="isPwd ? $t('login.showPassword') : $t('login.hidePassword')"
                  :aria-pressed="!isPwd"
                  @click="isPwd = !isPwd"
                >
                  <q-tooltip>{{ isPwd ? $t('login.showPassword') : $t('login.hidePassword') }}</q-tooltip>
                </q-btn>
              </template>
            </q-input>

            <div class="row justify-between items-center login-footer-row">
              <q-checkbox
                v-model="isRememberMe"
                :label="$t('login.rememberMe')"
                color="primary"
                size="sm"
                dense
                class="remember-check"
              />
              <q-btn
                flat
                :label="$t('login.forgotPassword')"
                color="primary"
                no-caps
                dense
                class="forgot-btn"
                @click="openForgotPassword"
              />
            </div>

            <div v-if="errorMsg" class="login-error q-mt-md" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="18px" />
              <span>{{ errorMsg }}</span>
            </div>

            <q-btn
              type="submit"
              color="primary"
              unelevated
              rounded
              class="full-width login-submit q-mt-md"
              :loading="loading"
              :label="$t('login.submitBtn')"
              no-caps
            />
          </q-form>

          <p class="login-no-account">{{ $t('login.noAccount') }}</p>

          <div class="login-lang" role="group" :aria-label="$t('login.language')">
            <button
              v-for="l in locales"
              :key="l"
              type="button"
              class="lang-btn"
              :class="{ 'lang-btn--active': l === locale }"
              :aria-pressed="l === locale"
              @click="setLocale(l)"
            >{{ l.toUpperCase() }}</button>
          </div>
        </div>
      </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue';
import { useQuasar, type QInput } from 'quasar';
import type { LoginDto } from 'src/interfaces/ui/auth/loginDto';
import LogoView from 'src/components/graphic/LogoView.vue';
import ForgotPasswordDialog from 'src/components/form/user/ForgotPasswordDialog.vue';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';
import { useRouter, useRoute } from 'vue-router';
import { useLocale } from 'src/composables/useLocale';

const q = useQuasar();

function openForgotPassword() {
  q.dialog({ component: ForgotPasswordDialog });
}
const login = ref<LoginDto>({ pseudo: '', password: '' });
const isPwd = ref(true);
const loading = ref(false);
const isRememberMe = ref(false);
const errorMsg = ref('');
const { locale, locales, setLocale } = useLocale();
const pseudoInput = ref<QInput | null>(null);
const passwordInput = ref<QInput | null>(null);
const authStore = AuthStore();
const router = useRouter();
const route = useRoute();

onMounted(() => {
  const value = session.getSouvenir();
  if (value) {
    isRememberMe.value = true;
    login.value.pseudo = value;
  }
  // Remembered username: straight to the password.
  (login.value.pseudo ? passwordInput : pseudoInput).value?.focus();
});

async function submit() {
  errorMsg.value = '';
  try {
    loading.value = true;
    const { id, error } = await authStore.login(login.value, isRememberMe.value);
    if (id) {
      const redirect = route.query.redirect as string;
      await router.push(redirect ? redirect : { name: 'home' });
    } else {
      errorMsg.value = error ?? '';
      login.value.password = '';
      await nextTick();
      passwordInput.value?.resetValidation();
      passwordInput.value?.focus();
    }
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  position: relative;
  background: #1A1542;
}

.login-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    radial-gradient(ellipse 80% 60% at 50% 0%, rgba(139, 92, 246, 0.45) 0%, transparent 55%),
    radial-gradient(ellipse 55% 45% at 90% 100%, rgba(99, 102, 241, 0.35) 0%, transparent 55%),
    radial-gradient(ellipse 45% 40% at 0% 60%, rgba(167, 139, 250, 0.25) 0%, transparent 50%),
    radial-gradient(ellipse 40% 30% at 60% 50%, rgba(109, 40, 217, 0.20) 0%, transparent 60%),
    linear-gradient(160deg, #12103A 0%, #1E1A52 40%, #160F3A 70%, #1A1542 100%);
}

.login-card {
  position: relative;
  z-index: 2;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(20px) saturate(1.6);
  -webkit-backdrop-filter: blur(20px) saturate(1.6);
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 24px;
  box-shadow:
    0 24px 64px rgba(99, 102, 241, 0.20),
    0 0 0 1px rgba(255, 255, 255, 0.40),
    inset 0 1px 0 rgba(255, 255, 255, 0.90);
  padding: 40px 36px;
  width: 420px;
  max-width: 90vw;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

@media (max-width: 599px) {
  .login-card {
    width: 100vw;
    max-width: 100vw;
    min-height: 100dvh;
    border-radius: 0;
    padding: 48px 24px 32px;
    justify-content: center;
    box-shadow: none;
  }
}

.login-title {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  font-weight: 400;
  letter-spacing: 0.04em;
  color: #4B5563;
  margin: 6px 0 20px;
  text-align: center;
  line-height: 1.3;
}

.login-form {
  width: 100%;
  display: flex;
  flex-direction: column;
}

/* Override Quasar input styles dans la card */
.login-form :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.70);
  border-radius: 10px;
}

.login-form :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(99, 102, 241, 0.20);
  border-radius: 10px;
}

.login-form :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: #6366F1;
  border-radius: 10px;
}

.login-form :deep(.q-field__label) {
  color: #4B5563;
}

.login-form :deep(.q-field__native) {
  color: #1E1B4B;
  font-family: 'Inter', sans-serif;
}

.login-footer-row {
  margin-top: 4px;
  margin-bottom: 0;
}

@media (max-width: 599px) {
  .login-footer-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}

.remember-check {
  font-size: 13px;
  color: #4B5563;
  font-family: 'Inter', sans-serif;
}

.forgot-btn {
  font-size: 13px !important;
  color: #4338CA !important;
}

.login-error {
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

.login-no-account {
  margin: 20px 0 0;
  font-size: 13px;
  color: #4B5563;
  text-align: center;
  line-height: 1.5;
}

.login-lang {
  display: flex;
  gap: 4px;
  margin-top: 12px;
}

.lang-btn {
  border: 1px solid rgba(67, 56, 202, 0.25);
  background: transparent;
  color: #4338CA;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
}

.lang-btn--active {
  background: #4338CA;
  border-color: #4338CA;
  color: #fff;
}

.lang-btn:focus-visible {
  outline: 2px solid #4338CA;
  outline-offset: 2px;
}

.login-submit {
  height: 44px;
  font-size: 15px !important;
  font-weight: 600 !important;
  letter-spacing: 0.01em;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.35) !important;
  transition: all 180ms ease !important;
}

.login-submit:hover {
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.45) !important;
  transform: translateY(-1px);
}

@media (max-width: 599px) {
  .login-wrapper {
    align-items: flex-start;
  }
}
</style>
