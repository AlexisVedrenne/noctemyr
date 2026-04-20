<template>
  <q-page class="flex flex-center bg-dark">
    <q-card class="q-pa-lg" style="min-width: 380px; background: #1a1a2e; border: 1px solid rgba(0,255,255,0.15)">
      <q-card-section class="text-center">
        <div class="text-h6 text-accent">Nouveau mot de passe</div>
        <p class="text-grey-5 q-mt-xs">Choisissez un nouveau mot de passe pour votre compte.</p>
      </q-card-section>

      <q-form @submit="submit" class="q-px-md q-pb-md">
        <q-input
          v-model="newPassword"
          label="Nouveau mot de passe"
          outlined
          color="accent"
          type="password"
          :rules="[(val) => (val && val.length >= 6) || 'Minimum 6 caractères.']"
          class="q-mb-md"
        >
          <template #prepend><q-icon name="lock_open" color="accent" /></template>
        </q-input>

        <q-banner v-if="error" class="bg-negative text-white q-mb-md rounded-borders">
          {{ error }}
        </q-banner>

        <q-btn
          label="Réinitialiser"
          color="accent"
          class="full-width"
          rounded
          no-caps
          type="submit"
          :loading="loading"
        />
      </q-form>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';

const route = useRoute();
const router = useRouter();
const newPassword = ref('');
const loading = ref(false);
const error = ref('');
const token = ref('');

onMounted(() => {
  token.value = (route.query.token as string) ?? '';
  if (!token.value) error.value = 'Lien invalide.';
});

async function submit() {
  loading.value = true;
  error.value = '';
  try {
    await api.post('auth/reset-password', { token: token.value, newPassword: newPassword.value });
    notify.doneNotify('Mot de passe réinitialisé. Vous pouvez vous connecter.');
    await router.push({ name: 'login' });
  } catch (e: unknown) {
    error.value = (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Une erreur est survenue.';
  } finally {
    loading.value = false;
  }
}
</script>
