<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Créer un nouveau personnage</div>
        <p class="text-grey-5 text-center q-mt-xs">Renseignez les informations du personnage.</p>
      </q-card-section>
      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <q-input
            v-model="form.name"
            label="Nom du personnage"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Nom requis.']"
            class="q-mb-md"
          >
            <template #prepend> <q-icon name="person" color="accent" /> </template>
          </q-input>
          <q-select
            v-model="form.typeId"
            :options="typeOptions"
            label="Type de personnage"
            outlined
            color="accent"
            emit-value
            map-options
            :rules="[(val) => !!val || 'Type requis.']"
            class="q-mb-md"
          >
            <template #prepend> <q-icon name="category" color="accent" /> </template>
          </q-select>
          <!-- Media selection removed for creation; handled in configuration -->
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            flat
            label="Annuler"
            color="grey-6"
            @click="onDialogCancel"
            no-caps
            :disable="loading"
          />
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
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const characterTypeStore = CharacterTypeStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const loading = ref(false);
const form = ref({ name: '', typeId: '' as string | null, mediaFileId: null as string | null });
const typeOptions = computed(() =>
  characterTypeStore.getCharacterTypes.map((t) => ({ label: t.name, value: t.id })),
);
async function submitForm() {
  try {
    loading.value = true;
    const payload = {
      name: form.value.name,
      type: { id: form.value.typeId },
      mediaFileId: null,
      campaign: { id: campaignStore.currentCampaignId as string },
      inventory: '',
      tokens: [],
    } as unknown as CharacterDto;
    await characterStore.createCharacter(payload, campaignStore.currentCampaignId as string);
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
}
</style>
