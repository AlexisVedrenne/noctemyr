<template>
  <q-item dense>
    <q-item-section avatar>
      <q-avatar color="primary" text-color="white" size="32px">{{ stage.level }}</q-avatar>
    </q-item-section>
    <q-item-section>
      <div class="text-subtitle2">{{ stage.name || $t('map.stageItem.unnamed') }}</div>
      <div class="text-caption text-grey-5">{{ $t('map.stageItem.level', { level: stage.level }) }}</div>
    </q-item-section>
    <q-item-section side class="row no-wrap items-center q-gutter-xs">
      <q-btn flat round dense size="sm" icon="arrow_upward" color="accent" :disable="disableUp" @click="$emit('move-up')" />
      <q-btn flat round dense size="sm" icon="arrow_downward" color="accent" :disable="disableDown" @click="$emit('move-down')" />
    </q-item-section>
    <q-menu context-menu>
      <q-list dense>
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
import type { StageLite } from './types';
const props = defineProps<{
  stage: StageLite;
  disableUp?: boolean;
  disableDown?: boolean;
  idMap?: string;
}>();

const emit = defineEmits<{
  (e: 'move-up'): void;
  (e: 'move-down'): void;
  (e: 'deleted', id?: string): void;
}>();

import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import dialog from 'src/plugin/dialog';
import MapStageConfigDialog from './MapStageConfigDialog.vue';
const { t } = useI18n();
const mapStore = MapStore();
const campaignStore = CampaignStore();

function onDelete() {
  const id = props.stage.id;
  if (!id) {
    emit('deleted');
    return;
  }
  dialog.showDialog(
    t('map.actions.warning'),
    t('map.stageItem.deleteMsg', { name: props.stage.name || '' }),
    t('map.actions.confirmDelete'),
    async () => {
      await mapStore.deleteStage(id, campaignStore.currentCampaignId as string);
      emit('deleted', id);
    },
    t('map.stageItem.deleteHeader'),
  );
}

function onConfigure() {
  dialog.showDialogComponent(
    MapStageConfigDialog,
    async () => {
      if (campaignStore.currentCampaignId) {
        await mapStore.fetchAll(campaignStore.currentCampaignId);
      }
    },
    { stage: props.stage, idMap: props.idMap },
  );
}
</script>
