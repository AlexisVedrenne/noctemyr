<template>
  <q-item clickable v-ripple draggable="true" @dragstart="onDragStart">
    <q-item-section avatar>
      <q-avatar size="28px" color="secondary">
        <img :src="`${api.defaults.baseURL}/media/file/${character.mediaFileId}?thumbnail=true`" />
      </q-avatar>
    </q-item-section>
    <q-item-section>
      <q-item-label>{{ character.name }}</q-item-label>
      <q-item-label caption>{{ character.owner?.pseudo }}</q-item-label>
    </q-item-section>

    <q-item-section side>
      <q-badge color="accent">{{ character.type.name }}</q-badge>
    </q-item-section>

    <q-menu context-menu>
      <q-list dense>
        <q-item clickable v-close-popup @click="onConfigure">
          <q-item-section avatar><q-icon name="settings" /></q-item-section>
          <q-item-section>Configurer</q-item-section>
        </q-item>
        <q-item class="text-negative" clickable v-close-popup @click="onDelete">
          <q-item-section avatar><q-icon name="delete" /></q-item-section>
          <q-item-section>Supprimer</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-item>
</template>

<script setup lang="ts">
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import dialog from 'src/plugin/dialog';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { api } from 'src/boot/axios';

const props = defineProps<{
  character: CharacterDto;
}>();

function onConfigure() {
  dialog.showDialogComponent(CharacterConfigDialog, () => {}, { character: props.character });
}

const characterStore = CharacterStore();
const campaignStore = CampaignStore();

function onDelete() {
  const name = props.character.name || '';
  dialog.showDialog(
    'Attention',
    `Voulez-vous supprimer le personnage '${name}' ?`,
    'Confirmer et supprimer',
    async () => {
      await characterStore.deleteCharacter(
        props.character.id,
        campaignStore.currentCampaignId as string,
      );
    },
    'Suppression du personnage...',
  );
}

function onDragStart(e: DragEvent) {
  if (!e.dataTransfer) return;
  const payload = { id: props.character.id };
  e.dataTransfer.setData('application/x-noctaris-character', JSON.stringify(payload));
  e.dataTransfer.effectAllowed = 'copy';
}
</script>
