<template>
  <q-item clickable v-ripple :active="map.id === mapStore.currentMapId" :data-id="map.id">
    <q-item-section avatar>
      <q-avatar square size="32px">
        <q-img
          v-if="map.stages[0]?.mediaFileId"
          :src="mediaUrl(map.stages[0].mediaFileId, true)"
          ratio="1"
        />
        <q-icon v-else name="image" />
      </q-avatar>
    </q-item-section>
    <q-item-section>
      <div class="text-body1">{{ map.name }}</div>
      <div class="text-caption text-grey-6">
        {{ $t('map.item.stageInfo', { count: map.stages.length, size: map.gridSize }) }}
      </div>
    </q-item-section>
    <q-item-section side>
      <q-badge v-if="map.id === mapStore.currentMapId" color="accent">{{ $t('map.item.active') }}</q-badge>
    </q-item-section>
    <q-menu context-menu>
      <q-list dense>
        <q-item clickable v-close-popup @click="onActivate">
          <q-item-section avatar><q-icon name="check_circle" /></q-item-section>
          <q-item-section>{{ $t('map.item.activate') }}</q-item-section>
        </q-item>
        <q-item clickable v-close-popup @click="onConfigure">
          <q-item-section avatar><q-icon name="settings" /></q-item-section>
          <q-item-section>{{ $t('map.actions.configure') }}</q-item-section>
        </q-item>
        <q-item class="text-negative" clickable v-close-popup @click="onDelete">
          <q-item-section avatar><q-icon name="delete" /></q-item-section>
          <q-item-section>{{ $t('map.actions.delete') }}</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-item>
</template>
<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import dialog from 'src/plugin/dialog';
import MapConfigDialog from './MapConfigDialog.vue';

const props = defineProps<{ map: MapDto }>();

const { t } = useI18n();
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
    t('map.actions.warning'),
    t('map.item.deleteMsg', { name: props.map.name }),
    t('map.actions.confirmDelete'),
    async () => {
      if (campaign.currentCampaignId) {
        await mapStore.deleteMap(props.map.id, campaign.currentCampaignId);
      }
    },
    t('map.item.deleteHeader'),
  );
}
</script>
