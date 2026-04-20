<template>
  <q-page class="flex flex-center bg-dark">
    <q-card class="q-pa-lg" style="min-width: 400px; background: #1a1a2e; border: 1px solid rgba(0,255,255,0.15)">
      <q-card-section class="text-center">
        <div class="text-h6 text-accent">Créer votre compte</div>
        <p class="text-grey-5 q-mt-xs">Vous avez été invité à rejoindre Noctaris.</p>
      </q-card-section>

      <q-banner v-if="invalidToken" class="bg-negative text-white q-mb-md rounded-borders">
        Ce lien d'invitation est invalide ou a expiré.
      </q-banner>

      <q-form v-else @submit="submit" class="q-px-md q-pb-md">
        <q-input v-model="form.pseudo" label="Pseudo" outlined color="accent"
          :rules="[(val) => !!val || 'Requis.']" class="q-mb-md">
          <template #prepend><q-icon name="badge" color="accent" /></template>
        </q-input>

        <q-input v-model="form.firstName" label="Prénom" outlined color="accent"
          :rules="[(val) => !!val || 'Requis.']" class="q-mb-md">
          <template #prepend><q-icon name="person" color="accent" /></template>
        </q-input>

        <q-input v-model="form.lastName" label="Nom" outlined color="accent"
          :rules="[(val) => !!val || 'Requis.']" class="q-mb-md">
          <template #prepend><q-icon name="person_outline" color="accent" /></template>
        </q-input>

        <q-input v-model="form.password" label="Mot de passe" outlined color="accent"
          type="password" :rules="[(val) => (val && val.length >= 6) || 'Minimum 6 caractères.']" class="q-mb-md">
          <template #prepend><q-icon name="lock" color="accent" /></template>
        </q-input>

        <q-btn label="Créer mon compte" color="accent" class="full-width" rounded no-caps
          type="submit" :loading="loading" />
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
const loading = ref(false);
const invalidToken = ref(false);
const token = ref('');

const form = ref({ pseudo: '', firstName: '', lastName: '', password: '' });

onMounted(() => {
  token.value = (route.query.token as string) ?? '';
  if (!token.value) invalidToken.value = true;
});

async function submit() {
  loading.value = true;
  try {
    await api.post('auth/register/invitation', { ...form.value, token: token.value });
    notify.doneNotify('Compte créé ! Vous pouvez vous connecter.');
    await router.push({ name: 'login' });
  } catch (e: unknown) {
    const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
    if (msg?.includes('invalide') || msg?.includes('expiré')) invalidToken.value = true;
    else notify.errorNotify(msg ?? 'Une erreur est survenue.');
  } finally {
    loading.value = false;
  }
}
</script>
