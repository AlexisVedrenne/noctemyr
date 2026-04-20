<template>
  <q-item clickable v-ripple :active="map.id === mapStore.currentMapId" :data-id="map.id">
    <q-item-section avatar>
      <q-avatar square size="32px">
        <q-img
          v-if="map.stages[0]?.mediaFileId"
          :src="`${api.defaults.baseURL}/media/file/${map.stages[0].mediaFileId}?thumbnail=true`"
          ratio="1"
        />
        <q-icon v-else name="image" />
      </q-avatar>
    </q-item-section>
    <q-item-section>
      <div class="text-body1">{{ map.name }}</div>
      <div class="text-caption text-grey-6">
        {{ map.stages.length }} Etage(s) - Grille {{ map.gridSize }}px
      </div>
    </q-item-section>
    <q-item-section side>
      <q-badge v-if="map.id === mapStore.currentMapId" color="accent">Actif</q-badge>
    </q-item-section>
    <q-menu context-menu>
      <q-list dense>
        <q-item clickable v-close-popup @click="onActivate">
          <q-item-section avatar><q-icon name="check_circle" /></q-item-section>
          <q-item-section>Activer</q-item-section>
        </q-item>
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
import { api } from 'src/boot/axios';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import dialog from 'src/plugin/dialog';
import MapConfigDialog from './MapConfigDialog.vue';

const props = defineProps<{ map: MapDto }>();

const campaign = CampaignStore();
const mapStore = MapStore();

function onActivate() {
  if (props.map.id !== mapStore.currentMapId) {
    mapStore.setCurrentMap(props.map.id);
  }
}

function onConfigure() {
  dialog.showDialogComponent(MapConfigDialog, () => {}, { map: props.map });
}

function onDelete() {
  dialog.showDialog(
    'Attention',
    `Vous êtes sur de vouloir supprimer la scéne '${props.map.name}' ?`,
    'Confirmer et supprimer',
    async () => {
      if (campaign.currentCampaignId) {
        await mapStore.deleteMap(props.map.id, campaign.currentCampaignId);
      }
    },
    'Suppression de la scéne.',
  );
}
</script>
