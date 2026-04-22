<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md" style="min-width: 420px">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Mon profil</div>
        <p class="text-grey-5 text-center q-mt-xs">Modifier vos informations personnelles</p>
      </q-card-section>

      <q-tabs v-model="activeTab" dense active-color="accent" indicator-color="accent" class="q-mt-sm">
        <q-tab name="profile" label="Profil" icon="person" no-caps />
        <q-tab name="password" label="Mot de passe" icon="lock" no-caps />
      </q-tabs>

      <q-separator />

      <q-tab-panels v-model="activeTab" animated>
        <!-- Onglet Profil -->
        <q-tab-panel name="profile">
          <q-form @submit="submitProfile">
            <div class="q-mb-md">
              <div class="text-caption text-grey-5 q-mb-xs">Mon ID (à partager pour rejoindre une campagne)</div>
              <div class="row items-center q-gutter-xs">
                <code class="text-caption text-accent" style="word-break: break-all">{{ userId ?? 'Non disponible' }}</code>
                <q-btn v-if="userId" flat round dense icon="content_copy" size="xs" color="grey-5" @click="copyId" />
              </div>
            </div>

            <q-separator class="q-mb-md" />

            <q-input
              v-model="profileForm.pseudo"
              label="Pseudo"
              outlined
              color="accent"
              :rules="[(val) => !!val || 'Pseudo requis.']"
              class="q-mb-md"
            >
              <template #prepend><q-icon name="badge" color="accent" /></template>
            </q-input>

            <q-input
              v-model="profileForm.firstName"
              label="Prénom"
              outlined
              color="accent"
              :rules="[(val) => !!val || 'Prénom requis.']"
              class="q-mb-md"
            >
              <template #prepend><q-icon name="person" color="accent" /></template>
            </q-input>

            <q-input
              v-model="profileForm.lastName"
              label="Nom"
              outlined
              color="accent"
              :rules="[(val) => !!val || 'Nom requis.']"
              class="q-mb-md"
            >
              <template #prepend><q-icon name="person_outline" color="accent" /></template>
            </q-input>

            <q-card-actions align="right">
              <q-btn flat label="Annuler" color="grey-6" @click="onDialogCancel" no-caps />
              <q-btn label="Sauvegarder" color="accent" rounded no-caps type="submit" :loading="loadingProfile" />
            </q-card-actions>
          </q-form>
        </q-tab-panel>

        <!-- Onglet Mot de passe -->
        <q-tab-panel name="password">
          <q-form @submit="submitPassword">
            <q-input
              v-model="passwordForm.currentPassword"
              label="Mot de passe actuel"
              outlined
              color="accent"
              type="password"
              :rules="[(val) => !!val || 'Requis.']"
              class="q-mb-md"
            >
              <template #prepend><q-icon name="lock" color="accent" /></template>
            </q-input>

            <q-input
              v-model="passwordForm.newPassword"
              label="Nouveau mot de passe"
              outlined
              color="accent"
              type="password"
              :rules="[(val) => (val && val.length >= 6) || 'Minimum 6 caractères.']"
              class="q-mb-md"
            >
              <template #prepend><q-icon name="lock_open" color="accent" /></template>
            </q-input>

            <q-card-actions align="right">
              <q-btn flat label="Annuler" color="grey-6" @click="onDialogCancel" no-caps />
              <q-btn label="Modifier" color="accent" rounded no-caps type="submit" :loading="loadingPassword" />
            </q-card-actions>
          </q-form>
        </q-tab-panel>
      </q-tab-panels>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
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
  if (userId.value) {
    void navigator.clipboard.writeText(userId.value);
  }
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

<style scoped>
.dialog-card {
  background: #1a1a2e;
  border: 1px solid rgba(0, 255, 255, 0.15);
}
</style>
