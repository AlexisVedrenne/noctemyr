<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-pa-md" style="min-width: 380px; background: #1a1a2e; border: 1px solid rgba(0,255,255,0.15)">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Mot de passe oublié</div>
        <p class="text-grey-5 text-center q-mt-xs">Entrez votre email pour recevoir un lien de réinitialisation.</p>
      </q-card-section>

      <q-form @submit="submit" class="q-mt-md q-px-sm">
        <q-input
          v-model="email"
          label="Email"
          outlined
          color="accent"
          type="email"
          :rules="[(val) => !!val || 'Email requis.']"
          class="q-mb-md"
        >
          <template #prepend><q-icon name="email" color="accent" /></template>
        </q-input>

        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="grey-6" @click="onDialogCancel" no-caps />
          <q-btn label="Envoyer" color="accent" rounded no-caps type="submit" :loading="loading" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const email = ref('');
const loading = ref(false);

async function submit() {
  loading.value = true;
  try {
    await api.post('auth/forgot-password', { email: email.value });
    notify.doneNotify('Si cet email existe, un lien vous a été envoyé.');
    onDialogOK();
  } catch {
    notify.errorNotify('Une erreur est survenue.');
  } finally {
    loading.value = false;
  }
}
</script>
