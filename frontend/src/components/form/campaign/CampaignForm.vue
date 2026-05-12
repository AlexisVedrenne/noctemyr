<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">
          {{ isEdit ? 'Modifier la campagne' : 'Créer une nouvelle campagne' }}
        </div>
        <p class="text-grey-5 text-center q-mt-xs">
          Renseignez les informations de base de votre campagne.
        </p>
      </q-card-section>

      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <!-- Cover — visible seulement en mode édition -->
          <div class="q-mb-md">
            <div class="text-subtitle2 text-grey-4 q-mb-xs">Image de couverture</div>
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="Campaign"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>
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

          <q-select
            v-if="!isEdit"
            v-model="form.gameSystemKey"
            :options="gameSystemOptions"
            label="Système de jeu"
            outlined
            color="accent"
            emit-value
            map-options
            class="q-mb-md"
          >
            <template #prepend>
              <q-icon name="casino" color="accent" />
            </template>
          </q-select>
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
import MediaUploader from 'src/components/media/MediaUploader.vue';
import { GAME_SYSTEM_LABELS } from 'src/game-systems';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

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
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const gameSystemOptions = Object.entries(GAME_SYSTEM_LABELS).map(([key, label]) => ({
  value: key,
  label,
}));

const form = ref<CampaignDto>({
  name: '',
  description: '',
  gameSystemKey: 'simple-jdr',
  world: { id: String(route.params.id || '') },
  worldId: String(route.params.id || ''),
});

onMounted(() => {
  if (props.campaign) {
    form.value = {
      id: props.campaign.id,
      name: props.campaign.name || '',
      description: props.campaign.description || '',
      cover: props.campaign.cover,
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
      const campaignId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(campaignId);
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
