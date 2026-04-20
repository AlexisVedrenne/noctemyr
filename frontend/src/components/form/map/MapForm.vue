<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Créer une nouvelle scène</div>
        <p class="text-grey-5 text-center q-mt-xs">
          Renseignez les informations de votre scène.
        </p>
      </q-card-section>

      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <q-input
            v-model="form.name"
            label="Nom de la scène"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Nom requis.']"
            class="q-mb-md"
          >
            <template #prepend>
              <q-icon name="movie_creation" color="accent" />
            </template>
          </q-input>

          <q-input
            v-model="form.description"
            type="textarea"
            label="Description"
            outlined
            color="accent"
            autogrow
            class="q-mb-md"
            :rules="[(val) => !!val || 'Description requise.']"
          >
            <template #prepend>
              <q-icon name="article" color="accent" />
            </template>
          </q-input>

          <q-input
            v-model.number="form.gridSize"
            type="number"
            label="Taille de grille (px)"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Taille requise.']"
          >
            <template #prepend>
              <q-icon name="grid_on" color="accent" />
            </template>
          </q-input>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="grey-6" @click="onDialogCancel" no-caps :disable="loading" />
          <q-btn
            label="Créer"
            color="primary"
            glossy
            rounded
            icon-right="add_circle"
            no-caps
            type="submit"
            :loading="loading"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import type { MapDto } from 'src/interfaces/api/map/mapDto';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();
const loading = ref(false);

const form = ref({
  name: '',
  description: '',
  gridSize: 256,
});

async function submitForm() {
  try {
    loading.value = true;
    const payload = {
      name: form.value.name,
      description: form.value.description,
      gridSize: Number(form.value.gridSize) || 0,
      stages: [],
      campaign: { id: campaignStore.currentCampaignId as string },
    } as unknown as MapDto;
    await mapStore.createMap(payload, campaignStore.currentCampaignId as string);
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.dialog-card {
  width: 520px;
  max-width: 90vw;
  background: rgba(25, 25, 45, 0.85);
  border: 1px solid rgba(139, 92, 246, 0.3);
  border-radius: 1rem;
  backdrop-filter: blur(10px);
  box-shadow: 0 0 30px rgba(120, 80, 255, 0.25);
  color: white;
}
</style>

