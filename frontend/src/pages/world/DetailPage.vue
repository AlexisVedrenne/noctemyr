<template>
  <q-page class="universe-page text-white">
    <!-- === LOADING === -->
    <div v-if="loading" class="loading-container column items-center justify-center">
      <q-spinner-grid color="accent" size="4rem" />
      <p class="q-mt-md text-grey-5">Chargement de l’univers...</p>
    </div>

    <!-- === CONTENU PRINCIPAL === -->
    <template v-else>
      <div v-if="world" class="universe-header">
        <q-img :src="`${api.defaults.baseURL}/media/file/${world.cover?.id}`" class="header-bg" />
        <div class="header-overlay"></div>

        <div class="header-content column items-center">
          <h2 class="q-mb-xs text-gradient">{{ world.name }}</h2>
          <p class="text-grey-5 text-center q-mb-md">{{ world.description }}</p>

          <div class="row q-gutter-sm justify-center">
            <q-btn
              no-caps
              color="accent"
              icon="play_arrow"
              label="Rejoindre une campagne"
              rounded
            />
            <q-btn
              no-caps
              v-if="isOwner"
              color="secondary"
              icon="settings"
              label="Gérer"
              rounded
              @click="editWorld"
            />
          </div>
        </div>
      </div>

      <!-- Onglets -->
      <q-tabs dense no-caps inline-label v-model="tab" class="bg-dark">
        <q-tab no-caps name="lore" label="Lore" icon="book" />
        <q-tab no-caps name="campaigns" label="Campagnes" icon="map" />
        <q-tab no-caps name="members" label="Membres" icon="group" />
        <q-tab no-caps name="resources" label="Ressources" />
      </q-tabs>

      <q-tab-panels v-model="tab" animated class="bg-body q-pa-lg">
        <q-tab-panel name="lore">
          <LoreSection :world="world!" />
        </q-tab-panel>

        <q-tab-panel name="campaigns">
          <CampaignList @refresh="refresh" :campaigns="world?.campaigns ?? []" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="members">
          <MemberList :members="players ?? []" :owner="world?.owner!" />
        </q-tab-panel>
        <q-tab-panel name="resources"> </q-tab-panel>
      </q-tab-panels>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { WorldStore } from 'src/stores/world';
import session from 'src/plugin/localStorage';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import CampaignList from 'src/components/worlds/CampaignList.vue';
import MemberList from 'src/components/worlds/MemberList.vue';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import type { UserDto } from 'src/interfaces/api/user/userDto';
import dialog from 'src/plugin/dialog';
import { api } from 'boot/axios';

const worldStore = WorldStore();
const route = useRoute();
const tab = ref('lore');
const world = ref<WorldDto>();
const loading = ref(true);
const isOwner = ref(false);
const players = ref<UserDto[]>();

onMounted(async () => {
  await refresh();
});

async function refresh() {
  try {
    world.value = await worldStore.fetch(route.params.id as string);
    players.value = await worldStore.fetchAllPlayer(world.value?.id ? world.value?.id : '');
    const s = session.getSession();
    if (world.value?.owner?.id === s?.user.id) {
      isOwner.value = true;
    }
  } finally {
    loading.value = false;
  }
}

function editWorld() {
  dialog.showDialogComponent(
    WorldForm,
    async () => {
      await refresh();
    },
    { world: world.value, mode: 'edit' } as unknown as Record<string, unknown>,
  );
}
</script>
