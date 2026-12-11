<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="profile-dialog" role="dialog" :aria-label="$t('layout.profile')">

      <!-- Header -->
      <div class="profile-header">
        <div class="avatar-ring">
          <div class="avatar-inner">
            <span class="avatar-initials">{{ initials }}</span>
          </div>
        </div>
        <div class="header-meta">
          <div class="header-name">{{ profileForm.pseudo || $t('profile.defaultPseudo') }}</div>
          <div class="header-sub">{{ profileForm.firstName }} {{ profileForm.lastName }}</div>
        </div>
        <button class="close-btn" :aria-label="$t('common.close')" @click="onDialogCancel">
          <q-icon name="mdi-close" size="18px" />
        </button>
      </div>

      <!-- Tabs -->
      <q-tabs
        v-model="activeTab"
        dense
        no-caps
        align="justify"
        active-color="primary"
        indicator-color="primary"
        class="profile-tabs"
      >
        <q-tab name="profile" icon="mdi-account-outline" :label="$t('profile.tabProfile')" />
        <q-tab name="password" icon="mdi-lock-outline" :label="$t('profile.tabSecurity')" />
      </q-tabs>

      <!-- Panels -->
      <q-tab-panels v-model="activeTab" animated class="profile-panels">

        <!-- Profil -->
        <q-tab-panel name="profile" class="q-pa-none">
          <q-form @submit="submitProfile" class="column q-gutter-sm">

            <div class="id-block">
              <div class="id-label">{{ $t('profile.shareId') }}</div>
              <div class="id-row">
                <code class="id-value">{{ userId ?? '—' }}</code>
                <button v-if="userId" type="button" class="id-copy" :aria-label="$t('profile.copyId')" @click="copyId">
                  <q-icon :name="copied ? 'mdi-check' : 'mdi-content-copy'" size="14px" />
                  <span v-if="copied" class="id-copied">{{ $t('profile.copied') }}</span>
                </button>
              </div>
              <div class="id-hint">{{ $t('profile.shareIdHint') }}</div>
            </div>

            <q-input
              v-model="profileForm.pseudo"
              :label="$t('profile.pseudoLabel')"
              outlined dark
              color="primary"
              class="profile-input"
              autocomplete="username"
              lazy-rules
              :rules="[(val) => !!val || $t('profile.pseudoRequired')]"
            >
              <template #prepend><q-icon name="mdi-badge-account-outline" color="primary" /></template>
            </q-input>

            <div class="name-row">
              <q-input
                v-model="profileForm.firstName"
                :label="$t('profile.firstNameLabel')"
                outlined dark
                color="primary"
                class="profile-input"
                autocomplete="given-name"
                lazy-rules
                :rules="[(val) => !!val || $t('common.required')]"
              >
                <template #prepend><q-icon name="mdi-account-outline" color="primary" /></template>
              </q-input>
              <q-input
                v-model="profileForm.lastName"
                :label="$t('profile.lastNameLabel')"
                outlined dark
                color="primary"
                class="profile-input"
                autocomplete="family-name"
                lazy-rules
                :rules="[(val) => !!val || $t('common.required')]"
              >
                <template #prepend><q-icon name="mdi-account-circle-outline" color="primary" /></template>
              </q-input>
            </div>

            <q-input
              v-model="profileForm.email"
              :label="$t('profile.emailLabel')"
              :hint="$t('profile.emailHint')"
              outlined dark
              color="primary"
              class="profile-input"
              type="text"
              inputmode="email"
              autocomplete="email"
              lazy-rules
              :rules="[
                (val) => !!val || $t('forgotPassword.emailRequired'),
                (val) => EMAIL_RE.test(val) || $t('forgotPassword.emailInvalid'),
              ]"
            >
              <template #prepend><q-icon name="mdi-email-outline" color="primary" /></template>
            </q-input>

            <div class="lang-row">
              <span class="lang-label">{{ $t('profile.language') }}</span>
              <LangSwitch dark class="lang-switch-inline" />
            </div>

            <!-- Applied at once and remembered on this device, like the language. -->
            <div class="lang-row">
              <span class="lang-label">
                {{ $t('profile.reducedMotion') }}
                <span class="motion-hint">{{ systemReduced ? $t('profile.reducedMotionSystem') : $t('profile.reducedMotionHint') }}</span>
              </span>
              <q-toggle
                :model-value="userReduced || systemReduced"
                :disable="systemReduced"
                color="primary"
                :aria-label="$t('profile.reducedMotion')"
                @update:model-value="setUserReduced"
              />
            </div>

            <div v-if="profileError" class="form-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="18px" />
              <span>{{ profileError }}</span>
            </div>

            <div class="form-actions">
              <button type="button" class="btn-cancel" @click="onDialogCancel">{{ $t('common.close') }}</button>
              <q-btn :label="$t('common.save')" type="submit" no-caps unelevated rounded
                class="btn-save" :loading="loadingProfile" />
            </div>
          </q-form>
        </q-tab-panel>

        <!-- Sécurité -->
        <q-tab-panel name="password" class="q-pa-none">
          <q-form ref="passwordFormRef" @submit="submitPassword" class="column q-gutter-sm">

            <q-input
              v-model="passwordForm.currentPassword"
              :label="$t('profile.currentPasswordLabel')"
              stack-label
              outlined dark type="password"
              color="primary"
              class="profile-input"
              autocomplete="current-password"
              lazy-rules
              :rules="[(val) => !!val || $t('common.required')]"
            >
              <template #prepend><q-icon name="mdi-lock-outline" color="primary" /></template>
            </q-input>

            <q-input
              v-model="passwordForm.newPassword"
              :label="$t('profile.newPasswordLabel')"
              stack-label
              outlined dark
              :type="showPwd ? 'text' : 'password'"
              color="primary"
              class="profile-input"
              autocomplete="new-password"
              lazy-rules
              :rules="[(val) => isStrongPassword(val) || $t('auth.password.notStrong')]"
            >
              <template #prepend><q-icon name="mdi-lock-open-outline" color="primary" /></template>
              <template #append>
                <q-btn
                  flat round dense color="primary"
                  :icon="showPwd ? 'mdi-eye-outline' : 'mdi-eye-off-outline'"
                  :aria-label="showPwd ? $t('login.hidePassword') : $t('login.showPassword')"
                  :aria-pressed="showPwd"
                  @click="showPwd = !showPwd"
                />
              </template>
            </q-input>
            <div><PasswordRules dark :password="passwordForm.newPassword" /></div>

            <div v-if="passwordError" class="form-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="18px" />
              <span>{{ passwordError }}</span>
            </div>

            <div class="form-actions">
              <button type="button" class="btn-cancel" @click="onDialogCancel">{{ $t('common.close') }}</button>
              <q-btn :label="$t('profile.changePasswordBtn')" type="submit" no-caps unelevated rounded
                class="btn-save" :loading="loadingPassword" />
            </div>
          </q-form>
        </q-tab-panel>

      </q-tab-panels>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue';
import { useDialogPluginComponent, type QForm } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { isStrongPassword } from 'src/utils/passwordPolicy';
import PasswordRules from 'src/components/form/user/PasswordRules.vue';
import LangSwitch from 'src/components/graphic/LangSwitch.vue';
import { useReducedMotion } from 'src/composables/useReducedMotion';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const { t } = useI18n();
const auth = AuthStore();
const activeTab = ref('profile');
const { userReduced, systemReduced, setUserReduced } = useReducedMotion();
const loadingProfile = ref(false);
const loadingPassword = ref(false);
const profileError = ref('');
const passwordError = ref('');
const showPwd = ref(false);
const copied = ref(false);
const passwordFormRef = ref<QForm | null>(null);

const profileForm = ref({ pseudo: '', firstName: '', lastName: '', email: '' });
const passwordForm = ref({ currentPassword: '', newPassword: '' });
const userId = ref<string | null>(null);

const initials = computed(() => {
  const f = profileForm.value.firstName?.[0] ?? '';
  const l = profileForm.value.lastName?.[0] ?? '';
  return (f + l).toUpperCase() || '?';
});

onMounted(() => {
  const user = session.getUser();
  if (user) {
    profileForm.value.pseudo = user.pseudo ?? '';
    profileForm.value.firstName = user.firstName ?? '';
    profileForm.value.lastName = user.lastName ?? '';
    profileForm.value.email = user.email ?? '';
    userId.value = user.id ?? null;
  }
});

async function copyId() {
  if (!userId.value) return;
  try {
    await navigator.clipboard.writeText(userId.value);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  } catch {
    notify.errorNotify(t('profile.copyFailed'));
  }
}

async function submitProfile() {
  loadingProfile.value = true;
  profileError.value = '';
  try {
    await auth.updateProfile({
      pseudo: profileForm.value.pseudo.trim(),
      firstName: profileForm.value.firstName.trim(),
      lastName: profileForm.value.lastName.trim(),
      email: profileForm.value.email.trim(),
    });
    onDialogOK();
  } catch (e: unknown) {
    profileError.value = apiErrorMessage(e);
  } finally {
    loadingProfile.value = false;
  }
}

async function submitPassword() {
  loadingPassword.value = true;
  passwordError.value = '';
  try {
    await auth.changePassword(passwordForm.value);
    passwordForm.value = { currentPassword: '', newPassword: '' };
    await nextTick();
    passwordFormRef.value?.resetValidation();
  } catch (e: unknown) {
    passwordError.value = apiErrorMessage(e);
  } finally {
    loadingPassword.value = false;
  }
}
</script>

<style scoped lang="scss">
.profile-dialog {
  width: 440px;
  max-width: 95vw;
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

// ── Header ──
.profile-header {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 20px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}

.avatar-ring {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  padding: 2px;
  background: linear-gradient(135deg, #6366F1, #A78BFA);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: rgba(20, 17, 56, 0.90);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-initials {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: #A78BFA;
  line-height: 1;
}

.header-meta {
  flex: 1;
  min-width: 0;
}

.header-name {
  font-family: 'Gloock', serif;
  font-size: 1.05rem;
  color: #EEF2FF;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-sub {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.55);
  margin-top: 2px;
}

.close-btn {
  position: absolute;
  top: 14px;
  right: 14px;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.45);
  display: flex;
  align-items: center;
  padding: 4px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: #EEF2FF;
    background: rgba(255, 255, 255, 0.06);
  }
}

// ── Tabs ──
.profile-tabs {
  background: rgba(10, 8, 30, 0.40);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);

  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    font-weight: 500;
    min-height: 44px;
    transition: color 150ms ease;

    &:hover { color: rgba(165, 180, 252, 0.80); }
    &.q-tab--active { color: #818CF8; }
  }

  :deep(.q-tab__indicator) {
    background: #818CF8;
  }
}

// ── Panels ──
.profile-panels {
  background: transparent;
  padding: 20px;

  :deep(.q-tab-panel) { padding: 0; }
}

// ── ID block ──
.id-block {
  background: rgba(99, 102, 241, 0.07);
  border: 1px solid rgba(167, 139, 250, 0.15);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 4px;
}

.id-label {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.50);
  margin-bottom: 4px;
}

.id-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.id-value {
  font-size: 11px;
  color: #A5B4FC;
  word-break: break-all;
  font-family: 'JetBrains Mono', monospace;
}

.id-copy {
  flex-shrink: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.45);
  display: flex;
  align-items: center;
  padding: 2px;
  border-radius: 4px;
  transition: color 150ms ease;

  &:hover { color: #818CF8; }
}

// ── Name row ──
.name-row {
  display: flex;
  gap: 12px;

  > * { flex: 1; min-width: 0; }
}

// ── Inputs ──
.profile-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 10px;
  }

  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.22);
    border-radius: 10px;
  }

  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: #818CF8;
    border-radius: 10px;
  }

  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.65); }
  :deep(.q-field__native) { color: #EEF2FF; font-family: 'Inter', sans-serif; }
}

// ── Actions ──
.form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 8px;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-save {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-family: 'Inter', sans-serif;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  transition: all 180ms ease !important;

  &:hover {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

.id-hint {
  margin-top: 6px;
  font-size: 12px;
  color: #C7D2FE;
  line-height: 1.4;
}

.id-copied {
  margin-left: 4px;
  font-size: 11px;
}

.lang-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 2px;
}

.lang-label {
  font-size: 13px;
  color: #C7D2FE;
}

.motion-hint {
  display: block;
  font-size: 12px;
  color: #8C99BA;
}

.lang-switch-inline {
  margin-top: 0 !important;
}

.form-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #FECACA;
  font-size: 13px;
  line-height: 1.4;
}
</style>
