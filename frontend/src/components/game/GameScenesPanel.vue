<template>
  <div>
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <q-input
          v-model="search"
          dense
          standout="bg-secondary"
          placeholder="Rechercher une scène"
          clearable
          class="col"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn dense no-caps color="primary" icon="add" @click="onCreateScene" />
      </div>
    </q-card-section>
    <q-separator />
    <q-card-section class="no-padding">
      <q-list separator>
        <ItemMap
          v-for="(m, index) in filteredMaps"
          :key="index"
          :map="m"
          @click="onClickMapItem"
          @deleted="initGame"
        />
      </q-list>
    </q-card-section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import MapForm from '../form/map/MapForm.vue';
import dialog from 'src/plugin/dialog';
import ItemMap from '../map/ItemMap.vue';

const campaign = CampaignStore();
const mapStore = MapStore();
const search = ref('');

const filteredMaps = computed(() => {
  const s = search.value.trim().toLowerCase();
  if (!s) return mapStore.maps;
  return mapStore.maps.filter((m) => m.name.toLowerCase().includes(s));
});

function onClickMapItem(e: Event) {
  const el = e.currentTarget as HTMLElement | null;
  const id = el?.dataset.id;
  if (id && id !== mapStore.currentMapId) {
    mapStore.setCurrentMap(id);
  }
}

function onCreateScene() {
  dialog.showDialogComponent(MapForm, async () => {
    await initGame();
  });
}

async function initGame() {
  if (campaign.currentCampaignId) {
    await mapStore.fetchAll(campaign.currentCampaignId);
  }
}
</script>
