<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">Ajouter une nouvelle carte</div>
        <p class="text-grey-5 text-center q-mt-xs">Renseignez les informations de votre carte.</p>
      </q-card-section>

      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <q-input
            v-model.number="form.level"
            type="number"
            label="Niveau de la carte"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Niveau requis.']"
          >
            <template #prepend>
              <q-icon name="mdi-stairs-up" color="accent" />
            </template>
          </q-input>

          <q-input
            v-model="form.name"
            label="Nom de la scène"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Nom requis.']"
            class="q-mb-md"
          >
            <template #prepend>
              <q-icon name="mdi-map-marker-radius-outline" color="accent" />
            </template>
          </q-input>

          <div class="row q-gutter-sm">
            <q-input
              class="col"
              dense
              v-model="form.width"
              type="number"
              label="Largeur"
              outlined
              color="accent"
              :rules="[(val) => !!val || 'Largeur requise.']"
            >
              <template #prepend>
                <q-icon name="mdi-arrow-expand-horizontal" color="accent" />
              </template>
            </q-input>

            <q-input
              class="col"
              dense
              v-model="form.height"
              type="number"
              label="Hauteur"
              outlined
              color="accent"
              :rules="[(val) => !!val || 'Hauteur requise.']"
            >
              <template #prepend>
                <q-icon name="mdi-arrow-expand-vertical" color="accent" />
              </template>
            </q-input>
          </div>

          <div class="row justify-center q-mb-md q-mt-md">
            <q-btn
              size="md"
              no-caps
              color="primary"
              icon="mdi-image-multiple"
              label="Choisir une carte"
              glossy
              rounded
              @click="openMediaExplorer = true"
            />
          </div>
          <div v-if="form.mediaFileId" class="row justify-center">
            <q-img
              style="border-radius: 20px"
              :src="`${api.defaults.baseURL}/media/file/${form.mediaFileId}?thumbnail=true`"
              height="10rem"
              width="10rem"
              class="bg-grey-2"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            flat
            label="Annuler"
            icon="mdi-cancel"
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
            icon="mdi-plus-circle"
            no-caps
            type="submit"
            :loading="loading"
          />
        </q-card-actions>
      </q-form>
    </q-card>
    <q-dialog v-model="openMediaExplorer">
      <q-card style="width: 90rem; max-width: 80vw">
        <q-card-section>
          <MediaExplorer
            :modelValue="folders"
            :baseFileUrl="`media/file`"
            :creatFolder="creatingFolder"
            @refresh="refresh"
            @select:file="selectFile"
          />
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import { MediaStore } from 'src/stores/media';
import { api } from 'src/boot/axios';

defineEmits([...useDialogPluginComponent.emits]);
const props = defineProps<{ idMap: string }>();

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const loading = ref(false);
const openMediaExplorer = ref(false);

const folders = ref([]);
const creatingFolder = ref({
  entityId: '',
  entityType: '',
  name: null,
  parentId: null,
});

onMounted(async () => {
  await refresh();
  creatingFolder.value = {
    entityId: props.idMap,
    entityType: 'Map',
    name: null,
    parentId: null,
  };
});

async function refresh() {
  folders.value = await mediaStore.fetchAllFolder('Map', props.idMap);
}
const form = ref({
  name: '',
  width: 0,
  height: 0,
  level: 0,
  mediaFileId: null as string | null,
});

function selectFile(mediaFileId: string) {
  form.value.mediaFileId = mediaFileId;
  const img = new Image();
  img.onload = () => {
    form.value.width = img.naturalWidth;
    form.value.height = img.naturalHeight;
  };
  img.src = `${api.defaults.baseURL}/media/file/${mediaFileId}`;
}

async function submitForm() {
  try {
    loading.value = true;
    const payload = {
      name: form.value.name,
      width: Number(form.value.width) || 0,
      height: Number(form.value.height) || 0,
      level: Number(form.value.level) || 0,
      mediaFileId: form.value.mediaFileId,
    } as unknown as MapStageDto;
    await mapStore.CreateMapStage(payload, props.idMap, campaignStore.currentCampaignId as string);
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
