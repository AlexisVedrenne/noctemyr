<template>
  <div class="world-card cursor-pointer" :class="type" @click="goToDetail">
    <div
      class="world-bg"
      :style="{ backgroundImage: `url(${api.defaults.baseURL}/media/file/${world.cover?.id})` }"
    ></div>
    <div class="world-content column justify-end">
      <h6 class="q-mb-xs">{{ world.name }}</h6>
      <p class="text-caption text-grey-5 ellipsis">{{ world.description }}</p>
    </div>

    <!-- Actions -->
    <div v-if="type === 'owned'" class="world-actions row justify-center items-center q-gutter-sm">
      <q-btn flat round icon="edit" color="secondary" @click.stop="editWorld" />
      <q-btn flat round icon="delete" color="negative" @click.stop="deleteWorld" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import { WorldStore } from 'src/stores/world';
import dialog from 'src/plugin/dialog';
import WorldForm from '../form/world/WorldForm.vue';
import { api } from 'boot/axios';

const props = defineProps<{
  world: Partial<WorldDto>;
  type: 'owned' | 'shared';
}>();

const router = useRouter();
const worldStore = WorldStore();

async function goToDetail() {
  await router.push({ name: 'worldDetail', params: { id: props.world.id } });
}

function deleteWorld() {
  dialog.showDialog(
    'Attention',
    `Vous êtes sur de vouloir supprimé le monde '${props.world.name}'`,
    'Confirmer & supprimer',
    async () => {
      await worldStore.deleteWorld(props.world.id!);
    },
    `Suppression de ${props.world.name} en cours...`,
  );
}

function editWorld() {
  dialog.showDialogComponent(
    WorldForm,
    async () => {
      // Après OK, les listes sont rafraîchies par le store via updateWorld
    },
    { world: props.world, mode: 'edit' } as unknown as Record<string, unknown>,
  );
}
</script>
