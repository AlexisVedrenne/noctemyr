<template>
  <div>
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <q-input
          v-model="search"
          dense
          standout="bg-secondary"
          placeholder="Rechercher un acteur"
          clearable
          class="col"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn dense no-caps color="primary" icon="add" @click="onCreateCharacter" />
      </div>
    </q-card-section>
    <q-separator />
    <q-card-section class="no-padding">
      <q-list bordered>
        <CharacterItem
          v-for="(character, index) in characters"
          :key="index"
          :character="character"
        />
      </q-list>
    </q-card-section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import dialog from 'src/plugin/dialog';
import CharacterForm from 'src/components/form/character/CharacterForm.vue';
import CharacterItem from '../character/CharacterItem.vue';

const search = ref<string>();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const characters = computed(() => characterStore.getCharacters);

function onCreateCharacter() {
  dialog.showDialogComponent(CharacterForm, async () => {
    if (campaignStore.currentCampaignId) {
      await characterStore.fetchAllByCampaign(campaignStore.currentCampaignId);
    }
  });
}
</script>
