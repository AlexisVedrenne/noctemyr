<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent text-center">
          {{ isEdit ? "Modifier l'univers" : 'Créer un nouvel univers' }}
        </div>
        <p class="text-grey-5 text-center q-mt-xs">
          {{
            isEdit
              ? 'Mettez à jour les informations de votre monde.'
              : 'Définissez les premières informations de votre monde.'
          }}
        </p>
      </q-card-section>

      <q-form @submit="submitForm" class="q-mt-md">
        <q-card-section>
          <!-- Cover — visible seulement en mode édition (worldId nécessaire pour le lier) -->
          <div v-if="isEdit" class="q-mb-md">
            <div class="text-subtitle2 text-grey-4 q-mb-xs">Image de couverture</div>
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="World"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>

          <q-input
            v-model="form.name"
            label="Nom de l'univers"
            outlined
            color="accent"
            :rules="[(val) => !!val || 'Nom requis.']"
            class="q-mb-md"
          >
            <template #prepend>
              <q-icon name="public" color="accent" />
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
import { ref, onMounted, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { WorldStore } from 'src/stores/world';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import session from 'src/plugin/localStorage';
import MediaUploader from 'src/components/media/MediaUploader.vue';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

const props = defineProps<{
  onSubmit?: (data: WorldDto) => Promise<void> | void;
  world?: WorldDto | null;
  mode?: 'create' | 'edit';
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const worldStore = WorldStore();
const loading = ref(false);
const localSession = ref();
const form = ref<WorldDto>({ name: '', description: '', owner: { id: '' } });
const isEdit = computed(() => props.mode === 'edit' || !!props.world?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

onMounted(() => {
  localSession.value = session.getUser();
  if (props.world) {
    form.value = {
      id: props.world.id,
      name: props.world.name || '',
      description: props.world.description || '',
      owner: props.world.owner,
      cover:props.world.cover,
      campaigns: props.world.campaigns,
      updatedAt: props.world.updatedAt,
      createdAt: props.world.createdAt,
    } as WorldDto;
  }
});

async function submitForm() {
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const worldId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(worldId);
      await worldStore.updateWorld(form.value);
    } else {
      form.value.owner!.id = localSession.value.id;
      await worldStore.createWorld(form.value);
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
