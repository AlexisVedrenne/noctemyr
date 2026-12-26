<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog profile-dialog" role="dialog" :aria-label="$t('layout.profile')">

      <!-- Header -->
      <div class="profile-header">
        <span class="avatar" :style="{ '--c': color }" aria-hidden="true">{{ initials }}</span>
        <div class="header-meta">
          <div class="header-name">{{ profileForm.pseudo || $t('profile.defaultPseudo') }}</div>
          <div class="header-sub">{{ profileForm.firstName }} {{ profileForm.lastName }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" class="close-btn" :aria-label="$t('common.close')" @click="onDialogCancel" />
      </div>

      <!-- Tabs -->
      <q-tabs
        v-model="activeTab"
        no-caps
        inline-label
        align="justify"
        class="profile-tabs"
      >
        <q-tab name="profile" icon="mdi-account-outline" :label="$t('profile.tabProfile')" />
        <q-tab name="password" icon="mdi-lock-outline" :label="$t('profile.tabSecurity')" />
        <q-tab name="storage" icon="mdi-harddisk" :label="$t('profile.tabStorage')" />
      </q-tabs>

      <!-- Panels -->
      <q-tab-panels v-model="activeTab" animated class="profile-panels">

        <!-- Profil -->
        <q-tab-panel name="profile">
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

            <div class="lang-row">
              <span class="lang-label">{{ $t('about.title') }}</span>
              <q-btn flat no-caps dense color="primary" icon="mdi-information-outline" :label="$t('about.open')" :to="{ name: 'about' }" />
            </div>

            <div v-if="profileError" class="form-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="18px" />
              <span>{{ profileError }}</span>
            </div>

            <div class="form-actions">
              <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.close')" @click="onDialogCancel" />
              <q-btn :label="$t('common.save')" type="submit" no-caps unelevated
                class="seuil-dialog-ok" :loading="loadingProfile" />
            </div>
          </q-form>
        </q-tab-panel>

        <!-- Sécurité -->
        <q-tab-panel name="password">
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
              <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.close')" @click="onDialogCancel" />
              <q-btn :label="$t('profile.changePasswordBtn')" type="submit" no-caps unelevated
                class="seuil-dialog-ok" :loading="loadingPassword" />
            </div>
          </q-form>
        </q-tab-panel>

        <!-- Stockage -->
        <q-tab-panel name="storage"><ProfileStorage /></q-tab-panel>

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
import ProfileStorage from 'src/components/storage/ProfileStorage.vue';
import LangSwitch from 'src/components/graphic/LangSwitch.vue';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { colorFor } from 'src/components/home/homeModel';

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
/** The user's default colour (the one the tables use when none is chosen). */
const color = computed(() => colorFor(userId.value ?? '', null));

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

<style scoped>
.profile-dialog { width: 520px; }

/* --- Head: the initial in the user's colour, pseudo, name --- */
.profile-header { display: flex; align-items: center; gap: 16px; padding: 20px 16px 16px 24px; }
.avatar {
  --c: #FDC800;
  flex: none; width: 56px; height: 56px; border-radius: 50%;
  display: grid; place-items: center;
  font-family: var(--sd-display); font-size: 1.5rem; color: #111827;
  background: var(--c); box-shadow: 0 0 0 2px var(--sd-night-1), 0 0 0 3px var(--sd-gold-line);
}
.header-meta { flex: 1; min-width: 0; }
.header-name { font-family: var(--sd-display); font-size: 1.5rem; line-height: 1.15; overflow-wrap: anywhere; }
.header-sub { font-size: 0.75rem; color: var(--sd-ink-muted); }
.close-btn { align-self: flex-start; color: var(--sd-ink-muted); }
.close-btn:hover { color: var(--sd-gold); }

.profile-tabs { padding: 0 8px; }
.profile-panels { flex: 1; min-height: 0; overflow-y: auto; }
.profile-panels :deep(.q-tab-panel) { padding: 20px 24px; }

/* --- Share id --- */
.id-block { padding: 12px 16px; border: 1px dashed var(--sd-line); border-radius: 4px; background: rgba(253, 200, 0, 0.03); }
.id-label { font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.id-row { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
.id-value { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-family: var(--sd-mono); font-size: 0.75rem; color: var(--sd-gold); }
.id-copy {
  display: inline-flex; align-items: center; gap: 4px; min-height: 32px; padding: 0 8px;
  background: none; border: 1px solid var(--sd-line-soft); border-radius: 4px; color: var(--sd-ink-muted); cursor: pointer;
}
.id-copy:hover { color: var(--sd-gold); border-color: var(--sd-line); }
.id-copied { font-size: 0.75rem; }
.id-hint { font-size: 0.75rem; color: var(--sd-ink-muted); line-height: 1.5; }

.name-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

/* --- Language, reduced motion --- */
.lang-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 8px 0; border-top: 1px solid var(--sd-line-soft); }
.lang-label { display: flex; flex-direction: column; gap: 2px; }
.motion-hint { font-size: 0.75rem; color: var(--sd-ink-muted); }

.form-actions { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding-top: 8px; }

@media (max-width: 600px) {
  .name-row { grid-template-columns: 1fr; }
  /* Three tabs side by side: the words are enough. */
  .profile-tabs :deep(.q-tab__icon) { display: none; }
  .profile-tabs :deep(.q-tab__label) { padding-left: 0; }
  .profile-header { padding: 16px 8px 12px 16px; }
  .profile-panels :deep(.q-tab-panel) { padding: 16px; }
}
</style>
