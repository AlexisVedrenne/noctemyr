<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Créer une nouvelle campagne</div>
        <p class="text-grey-5 text-center q-mt-xs">
          Renseignez les informations de base de votre campagne.
        </p>
      </q-card-section>

      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <q-input
            v-model="form.name"
            label="Nom de la campagne"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Nom requis.']"
            class="q-mb-md"
          >
            <template #prepend>
              <q-icon name="flag" color="accent" />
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
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="grey-6" @click="onDialogCancel" no-caps />
          <q-btn
            :label="isEdit ? 'Mettre à jour' : 'Créer'"
            color="primary"
            glossy
            rounded
            :icon-right="isEdit ? 'save' : 'add_circle'"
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
import { ref, computed, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useRoute } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const props = defineProps<{
  onSubmit?: (data: CampaignDto) => Promise<void> | void;
  campaign?: CampaignDto | null;
  mode?: 'create' | 'edit';
}>();

const route = useRoute();
const campaignStore = CampaignStore();
const loading = ref(false);
const isEdit = computed(() => props.mode === 'edit' || !!props.campaign?.id);

const form = ref<CampaignDto>({
  name: '',
  description: '',
  world: { id: String(route.params.id || '') },
  worldId: String(route.params.id || ''),
});

onMounted(() => {
  if (props.campaign) {
    form.value = {
      id: props.campaign.id,
      name: props.campaign.name || '',
      description: props.campaign.description || '',
      world: props.campaign.world,
      worldId: props.campaign.worldId,
      updatedAt: props.campaign.updatedAt,
      createdAt: props.campaign.createdAt,
    } as CampaignDto;
  }
});

async function submitForm() {
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      console.log(form.value);
      await campaignStore.updateCampign(form.value);
    } else {
      await campaignStore.createCampaign(form.value);
    }
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.dialog-card {
  width: 500px;
  max-width: 90vw;
  background: rgba(25, 25, 45, 0.85);
  border: 1px solid rgba(139, 92, 246, 0.3);
  border-radius: 1rem;
  backdrop-filter: blur(10px);
  box-shadow: 0 0 30px rgba(120, 80, 255, 0.25);
  color: white;
}
</style>
