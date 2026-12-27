<template>
  <q-page class="door" :class="{ 'door--leaving': leaving, 'door--still': reduced }">
    <SeuilSky :running="!leaving" />

    <main class="door-inner">
      <SeuilMark compact :pace="0.45" />
      <p class="tagline">{{ $t('login.tagline') }}</p>

      <q-form class="door-panel" novalidate @submit="submit">
        <p class="door-kicker">{{ $t('login.subtitle') }}</p>
        <q-input
          ref="pseudoInput"
          v-model="login.pseudo"
          :label="$t('login.pseudoLabel')"
          outlined
          dark
          autocomplete="username"
          name="username"
          :rules="[(val) => !!val || $t('common.required')]"
        >
          <template #prepend><q-icon name="mdi-account-outline" /></template>
        </q-input>

        <q-input
          ref="passwordInput"
          v-model="login.password"
          :type="isPwd ? 'password' : 'text'"
          :label="$t('login.passwordLabel')"
          outlined
          dark
          autocomplete="current-password"
          name="password"
          :rules="[(val) => !!val || $t('common.required')]"
        >
          <template #prepend><q-icon name="mdi-lock-outline" /></template>
          <template #append>
            <q-btn
              flat
              round
              dense
              :icon="isPwd ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
              :aria-label="isPwd ? $t('login.showPassword') : $t('login.hidePassword')"
              :aria-pressed="!isPwd"
              @click="isPwd = !isPwd"
            >
              <q-tooltip>{{ isPwd ? $t('login.showPassword') : $t('login.hidePassword') }}</q-tooltip>
            </q-btn>
          </template>
        </q-input>

        <div class="door-row">
          <q-checkbox v-model="isRememberMe" :label="$t('login.rememberMe')" dense dark class="remember" />
          <button type="button" class="link seuil-text-btn" @click="openForgotPassword">{{ $t('login.forgotPassword') }}</button>
        </div>

        <div v-if="errorMsg" class="door-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ errorMsg }}</span>
        </div>

        <div class="door-actions">
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            size="lg"
            class="seuil-gleam login-submit"
            :loading="loading"
            :label="$t('login.submitBtn')"
          />
          <!-- The sign-in click is the gesture that lets the browser play: with the sound or not. -->
          <q-btn
            outline
            round
            class="sound-choice"
            :class="{ 'sound-choice--on': withSound }"
            :icon="withSound ? 'mdi-music-note' : 'mdi-music-note-off'"
            :aria-label="$t('login.sound')"
            :aria-pressed="withSound"
            @click="withSound = !withSound"
          >
            <q-tooltip>{{ withSound ? $t('login.soundOn') : $t('login.soundOff') }}</q-tooltip>
          </q-btn>
        </div>
      </q-form>

      <p v-if="signupOpen" class="door-foot">
        {{ $t('login.noAccountOpen') }}
        <router-link class="link link--foot seuil-text-btn" :to="signupTo">{{ $t('login.createAccount') }}</router-link>
      </p>
      <p v-else class="door-foot">{{ $t('login.noAccount') }}</p>
      <LangSwitch dark />
      <router-link class="link link--foot seuil-text-btn" :to="{ name: 'about' }">{{ $t('about.open') }}</router-link>
    </main>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, nextTick } from 'vue';
import { useQuasar, type QInput } from 'quasar';
import { useRouter, useRoute } from 'vue-router';
import type { LoginDto } from 'src/interfaces/ui/auth/loginDto';
import ForgotPasswordDialog from 'src/components/form/user/ForgotPasswordDialog.vue';
import LangSwitch from 'src/components/graphic/LangSwitch.vue';
import SeuilSky from 'src/components/seuil/SeuilSky.vue';
import SeuilMark from 'src/components/seuil/SeuilMark.vue';
import { AuthStore } from 'src/stores/auth';
import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { useThreshold } from 'src/composables/ui/useThreshold';
import { useSignupOpen } from 'src/composables/auth/useSignupOpen';
import { campaignTokenOf } from 'src/utils/campaignJoinPath';

const LEAVE_MS = 900;
const q = useQuasar();
const authStore = AuthStore();
const router = useRouter();
const route = useRoute();
const { enabled, setEnabled } = useAmbianceSound();
const { reduced } = useReducedMotion();
const { markArrival } = useThreshold();
const { signupOpen } = useSignupOpen();
// On the way to a campaign invitation: the new account comes back to it.
const signupTo = computed(() => {
  const campaign = campaignTokenOf(route.query.redirect);
  return { name: 'signup', query: campaign ? { campaign } : {} };
});

const login = ref<LoginDto>({ pseudo: '', password: '' });
const isPwd = ref(true);
const loading = ref(false);
const isRememberMe = ref(false);
const errorMsg = ref('');
const pseudoInput = ref<QInput | null>(null);
const passwordInput = ref<QInput | null>(null);
/** Enter with the sound: the remembered choice by default. */
const withSound = ref(enabled.value);
const leaving = ref(false);

function openForgotPassword() {
  q.dialog({ component: ForgotPasswordDialog });
}

onMounted(() => {
  const value = session.getSouvenir();
  if (value) {
    isRememberMe.value = true;
    login.value.pseudo = value;
  }
  // Coming from sign-up: the new username is already known.
  if (typeof route.query.pseudo === 'string' && route.query.pseudo) login.value.pseudo = route.query.pseudo;
  // Remembered username: straight to the password.
  (login.value.pseudo ? passwordInput : pseudoInput).value?.focus();
  void openSetupIfFresh();
  void openDemo();
});

/** Demo instance: visitors have no account. Its administrator signs in at /#/?admin. */
async function openDemo() {
  if ('admin' in route.query) return;
  try {
    const { data } = await api.get<{ enabled: boolean }>('demo/status');
    if (data.enabled) await router.replace({ name: 'demo' });
  } catch {
    // Same as below: the form says what is wrong.
  }
}

/** Fresh instance (no account yet): the first-run page comes first. */
async function openSetupIfFresh() {
  try {
    const { data } = await api.get<{ needed: boolean }>('auth/bootstrap/status');
    if (data.needed) await router.replace({ name: 'setup' });
  } catch {
    // Server unreachable: the sign-in form shows the real error.
  }
}

/**
 * Signed in: this page was the threshold. The sound follows the choice (the click
 * lets the browser play), the night fades, and the home page brings its stage
 * forward without showing the entry screen again.
 */
async function cross() {
  if (withSound.value) setEnabled(true);
  else if (enabled.value) setEnabled(false);
  markArrival();
  leaving.value = true;
  if (!reduced.value) await new Promise((r) => setTimeout(r, LEAVE_MS));
  const redirect = route.query.redirect as string;
  await router.push(redirect ? redirect : { name: 'home' });
}

async function submit() {
  errorMsg.value = '';
  try {
    loading.value = true;
    const { id, error } = await authStore.login(login.value, isRememberMe.value);
    if (id) {
      await cross();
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
.door {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #03060D;
  display: grid;
  place-items: center;
}
.door-inner {
  position: relative;
  z-index: 1;
  width: min(440px, 100% - 32px);
  padding: 48px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  transition: opacity 0.9s ease, transform 0.9s var(--ease-out);
}
/* Crossing: the door fades and steps forward (no blur). */
.door--leaving .door-inner { opacity: 0; transform: scale(1.08); }
.tagline {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--ink-muted);
  opacity: 0;
  animation: door-up 0.8s 1s var(--ease-out) forwards;
}

.door-panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 24px;
  background: rgba(10, 22, 48, 0.88);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  opacity: 0;
  animation: door-up 0.8s 1.2s var(--ease-out) forwards;
}
.door-kicker {
  margin: 0 0 8px;
  font-size: 0.75rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-muted);
  text-align: center;
}
.door-panel :deep(.q-field__control) { background: var(--night-0); }
.door-panel :deep(.q-field__prepend .q-icon) { color: var(--gold); }
.door-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 44px; }
.remember { color: var(--ink-muted); font-size: 0.8125rem; }
.link {
  padding: 0; border: 0; background: none; cursor: pointer;
  color: var(--gold); font-family: var(--font-display); font-size: 0.875rem; min-height: 32px;
  white-space: nowrap;
}
.link { --cartouche-inset: -2px -12px; margin-right: 12px; }
.link--foot { margin: 0 12px; }
.door-error {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 8px 16px; border-radius: 4px;
  background: rgba(220, 38, 38, 0.15); border: 1px solid rgba(248, 113, 113, 0.45);
  color: #FCA5A5; font-size: 0.875rem;
}
.door-actions { display: flex; align-items: center; gap: 16px; margin-top: 8px; }
.login-submit { flex: 1; min-height: 56px; font-size: 1.15rem; }
.sound-choice { width: 56px; height: 56px; color: var(--ink-muted); border-color: rgba(255, 255, 255, 0.35); }
.sound-choice--on { color: var(--gold); }
.door-foot {
  margin: 0;
  max-width: 36ch;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--ink-muted);
  opacity: 0;
  animation: door-up 0.8s 1.4s var(--ease-out) forwards;
}
@keyframes door-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* Less motion: all at once. */
.door--still .tagline, .door--still .door-panel, .door--still .door-foot { animation: none; opacity: 1; }
.door--still .door-inner { transition: none; }
</style>
