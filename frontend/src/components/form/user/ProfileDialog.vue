<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="profile-card">

      <!-- HEADER -->
      <div class="profile-header">
        <div class="avatar-ring">
          <div class="avatar-inner">
            <span class="avatar-initials">{{ initials }}</span>
          </div>
        </div>
        <div class="header-meta">
          <div class="header-name">{{ profileForm.pseudo || 'Aventurier' }}</div>
          <div class="header-sub">{{ profileForm.firstName }} {{ profileForm.lastName }}</div>
        </div>
        <button class="close-btn" @click="onDialogCancel">
          <q-icon name="close" size="18px" />
        </button>
      </div>

      <!-- TABS -->
      <q-tabs
        v-model="activeTab"
        dense
        no-caps
        align="justify"
        active-color="accent"
        indicator-color="accent"
        class="profile-tabs"
      >
        <q-tab name="profile" icon="person" label="Profil" />
        <q-tab name="password" icon="lock" label="Sécurité" />
      </q-tabs>

      <!-- CONTENT -->
      <q-tab-panels v-model="activeTab" animated class="profile-panels">

        <!-- PROFIL -->
        <q-tab-panel name="profile" class="q-pa-none">
          <q-form @submit="submitProfile" class="column q-gutter-sm">

            <!-- ID de partage -->
            <div class="id-block">
              <div class="id-label">Identifiant de partage</div>
              <div class="id-row">
                <code class="id-value">{{ userId ?? '—' }}</code>
                <button v-if="userId" class="id-copy" @click.prevent="copyId">
                  <q-icon name="content_copy" size="14px" />
                </button>
              </div>
            </div>

            <q-input
              v-model="profileForm.pseudo"
              label="Pseudo"
              outlined
              dark
              color="accent"
              class="profile-input"
              :rules="[(val) => !!val || 'Pseudo requis']"
            >
              <template #prepend><q-icon name="badge" color="grey-6" /></template>
            </q-input>

            <div class="row q-col-gutter-sm">
              <div class="col-6">
                <q-input
                  v-model="profileForm.firstName"
                  label="Prénom"
                  outlined
                  dark
                  color="accent"
                  class="profile-input"
                  :rules="[(val) => !!val || 'Requis']"
                >
                  <template #prepend><q-icon name="person" color="grey-6" /></template>
                </q-input>
              </div>
              <div class="col-6">
                <q-input
                  v-model="profileForm.lastName"
                  label="Nom"
                  outlined
                  dark
                  color="accent"
                  class="profile-input"
                  :rules="[(val) => !!val || 'Requis']"
                >
                  <template #prepend><q-icon name="person_outline" color="grey-6" /></template>
                </q-input>
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="btn-cancel" @click="onDialogCancel">Annuler</button>
              <q-btn
                label="Sauvegarder"
                type="submit"
                no-caps
                unelevated
                class="btn-save"
                :loading="loadingProfile"
              />
            </div>
          </q-form>
        </q-tab-panel>

        <!-- PASSWORD -->
        <q-tab-panel name="password" class="q-pa-none">
          <q-form @submit="submitPassword" class="column q-gutter-sm">

            <q-input
              v-model="passwordForm.currentPassword"
              label="Mot de passe actuel"
              outlined
              dark
              type="password"
              color="accent"
              class="profile-input"
              :rules="[(val) => !!val || 'Requis']"
            >
              <template #prepend><q-icon name="lock" color="grey-6" /></template>
            </q-input>

            <q-input
              v-model="passwordForm.newPassword"
              label="Nouveau mot de passe"
              outlined
              dark
              type="password"
              color="accent"
              class="profile-input"
              :rules="[(val) => (val && val.length >= 6) || 'Minimum 6 caractères']"
            >
              <template #prepend><q-icon name="lock_open" color="grey-6" /></template>
            </q-input>

            <div class="form-actions">
              <button type="button" class="btn-cancel" @click="onDialogCancel">Annuler</button>
              <q-btn
                label="Modifier"
                type="submit"
                no-caps
                unelevated
                class="btn-save"
                :loading="loadingPassword"
              />
            </div>
          </q-form>
        </q-tab-panel>

      </q-tab-panels>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const auth = AuthStore();
const activeTab = ref('profile');
const loadingProfile = ref(false);
const loadingPassword = ref(false);

const profileForm = ref({ pseudo: '', firstName: '', lastName: '' });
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
    userId.value = user.id ?? null;
  }
});

function copyId() {
  if (userId.value) void navigator.clipboard.writeText(userId.value);
}

async function submitProfile() {
  loadingProfile.value = true;
  try {
    await auth.updateProfile(profileForm.value);
    onDialogOK();
  } finally {
    loadingProfile.value = false;
  }
}

async function submitPassword() {
  loadingPassword.value = true;
  try {
    await auth.changePassword(passwordForm.value);
    passwordForm.value = { currentPassword: '', newPassword: '' };
  } finally {
    loadingPassword.value = false;
  }
}
</script>

<style scoped lang="scss">
.profile-card {
  width: 420px;
  max-width: 95vw;
  background: #120d08;
  border: 1px solid rgba(229, 91, 19, 0.2);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6), 0 0 40px rgba(229, 91, 19, 0.06);
  color: #f0e8d8;
}

// ---- Header ----
.profile-header {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 20px 20px;
  background: linear-gradient(135deg, #1a0f08 0%, #1f1208 100%);
  border-bottom: 1px solid rgba(229, 91, 19, 0.1);
}

.avatar-ring {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  padding: 2px;
  background: linear-gradient(135deg, #e55b13, #c9a227);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: #1a0f08;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-initials {
  font-family: 'Gloock', serif;
  font-size: 1.2rem;
  color: #e55b13;
  line-height: 1;
}

.header-meta {
  flex: 1;
  min-width: 0;
}

.header-name {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: #f0e8d8;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-sub {
  font-size: 0.75rem;
  color: #6b5740;
  margin-top: 2px;
}

.close-btn {
  position: absolute;
  top: 14px;
  right: 14px;
  background: none;
  border: none;
  cursor: pointer;
  color: #6b5740;
  display: flex;
  align-items: center;
  padding: 4px;
  border-radius: 4px;
  transition: color 150ms ease;

  &:hover { color: #a08060; }
}

// ---- Tabs ----
.profile-tabs {
  background: #0e0905;
  border-bottom: 1px solid rgba(229, 91, 19, 0.1);

  :deep(.q-tab) {
    color: #6b5740;
    font-size: 0.8rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    min-height: 44px;
    transition: color 150ms ease;

    &:hover { color: #a08060; }
    &.q-tab--active { color: #e55b13; }
  }

  :deep(.q-tab__indicator) {
    background: #e55b13;
  }
}

// ---- Panels ----
.profile-panels {
  background: transparent;
  padding: 20px;

  :deep(.q-tab-panel) {
    padding: 0;
  }
}

// ---- ID block ----
.id-block {
  background: rgba(229, 91, 19, 0.05);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 4px;
}

.id-label {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #6b5740;
  margin-bottom: 4px;
}

.id-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.id-value {
  font-size: 0.72rem;
  color: #d18a47;
  word-break: break-all;
  font-family: monospace;
}

.id-copy {
  flex-shrink: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: #6b5740;
  display: flex;
  align-items: center;
  padding: 2px;
  border-radius: 4px;
  transition: color 150ms ease;

  &:hover { color: #e55b13; }
}

// ---- Inputs ----
.profile-input {
  :deep(.q-field__control) {
    background: rgba(10, 7, 4, 0.6);
  }
  :deep(.q-field__label) {
    color: #6b5740;
  }
  :deep(.q-field__native) {
    color: #f0e8d8;
  }
}

// ---- Actions ----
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
  font-size: 0.8rem;
  color: #6b5740;
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms ease;

  &:hover { color: #a08060; }
}

.btn-save {
  background: linear-gradient(135deg, #e55b13, #c94a08) !important;
  color: #fff !important;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 8px 20px;
  border-radius: 8px;
  letter-spacing: 0.02em;
}
</style>
