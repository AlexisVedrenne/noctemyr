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
        <q-btn dense no-caps color="primary" icon="add" @click="onCreateCharacter">
          <q-tooltip>Nouveau personnage</q-tooltip>
        </q-btn>
      </div>

      <!-- Filtres par type -->
      <div class="row q-gutter-xs q-mt-sm wrap">
        <q-chip
          dense
          clickable
          :outline="selectedType !== null"
          color="accent"
          text-color="white"
          @click="selectedType = null"
        >
          Tous
        </q-chip>
        <q-chip
          v-for="t in characterTypeStore.getCharacterTypes"
          :key="t.id"
          dense
          clickable
          :outline="selectedType !== t.id"
          color="grey-7"
          text-color="white"
          @click="selectedType = selectedType === t.id ? null : t.id"
        >
          {{ t.name }}
        </q-chip>
      </div>
    </q-card-section>

    <q-separator />

    <q-card-section class="no-padding">
      <q-list separator>
        <q-item
          v-for="character in filteredCharacters"
          :key="character.id"
          clickable
          v-ripple
          draggable="true"
          @dragstart="onDragStart($event, character)"
        >
          <q-item-section avatar>
            <q-avatar size="32px" color="grey-7">
              <img
                v-if="character.mediaFileId"
                :src="`${apiBase}/media/file/${character.mediaFileId}?thumbnail=true`"
              />
              <q-icon v-else name="person" color="white" />
            </q-avatar>
          </q-item-section>

          <q-item-section>
            <q-item-label>{{ character.name }}</q-item-label>
            <q-item-label caption class="text-grey-5">{{ character.owner?.pseudo || 'Sans joueur' }}</q-item-label>
          </q-item-section>

          <q-item-section side class="q-gutter-xs row items-center">
            <q-badge
              v-if="isOnStage(character.id)"
              color="positive"
              rounded
              outline
            >
              <q-icon name="place" size="10px" class="q-mr-xs" />Sur scène
            </q-badge>
            <q-badge v-if="character.type?.name" color="grey-7" rounded>
              {{ character.type.name }}
            </q-badge>
          </q-item-section>

          <q-menu context-menu>
            <q-list dense>
              <q-item
                v-if="!isOnStage(character.id) && currentStage"
                clickable
                v-close-popup
                @click="spawnOnStage(character.id)"
              >
                <q-item-section avatar><q-icon name="place" size="xs" /></q-item-section>
                <q-item-section>Placer sur la scène</q-item-section>
              </q-item>
              <q-item clickable v-close-popup @click="onConfigure(character)">
                <q-item-section avatar><q-icon name="settings" size="xs" /></q-item-section>
                <q-item-section>Configurer</q-item-section>
              </q-item>
              <q-item class="text-negative" clickable v-close-popup @click="onDelete(character)">
                <q-item-section avatar><q-icon name="delete" size="xs" color="negative" /></q-item-section>
                <q-item-section>Supprimer</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-item>

        <q-item v-if="filteredCharacters.length === 0">
          <q-item-section class="text-caption text-grey-6 text-center q-py-md">
            Aucun personnage trouvé.
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { CharacterStore } from 'src/stores/character';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import dialog from 'src/plugin/dialog';
import CharacterForm from 'src/components/form/character/CharacterForm.vue';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import { api } from 'src/boot/axios';

const search = ref('');
const selectedType = ref<string | null>(null);

const characterStore = CharacterStore();
const characterTypeStore = CharacterTypeStore();
const campaignStore = CampaignStore();
const mapStore = MapStore();
const tokenStore = TokenStore();

const apiBase = api.defaults.baseURL;

const currentStage = computed(() => mapStore.currentStage);

const filteredCharacters = computed(() => {
  let list = characterStore.getCharacters;
  const s = search.value.trim().toLowerCase();
  if (s) list = list.filter((c) => c.name?.toLowerCase().includes(s) || c.owner?.pseudo?.toLowerCase().includes(s));
  if (selectedType.value) list = list.filter((c) => c.type?.id === selectedType.value);
  return list;
});

function isOnStage(characterId?: string | null): boolean {
  if (!characterId || !currentStage.value?.id) return false;
  const tokens = tokenStore.getTokensByStage(currentStage.value.id);
  return tokens.some((t) => t.character?.id === characterId);
}

async function spawnOnStage(characterId?: string | null) {
  if (!characterId || !currentStage.value?.id) return;
  const cx = Math.floor((currentStage.value.width ?? 500) / 2);
  const cy = Math.floor((currentStage.value.height ?? 500) / 2);
  await tokenStore.createToken(characterId, currentStage.value.id, {
    positionX: cx,
    positionY: cy,
    rotation: 0,
  });
}

function onDragStart(e: DragEvent, character: CharacterDto) {
  if (!e.dataTransfer) return;
  e.dataTransfer.setData('application/x-noctaris-character', JSON.stringify({ id: character.id }));
  e.dataTransfer.effectAllowed = 'copy';
}

function onCreateCharacter() {
  dialog.showDialogComponent(CharacterForm, async () => {
    if (campaignStore.currentCampaignId) {
      await characterStore.fetchAllByCampaign(campaignStore.currentCampaignId);
    }
  });
}

function onConfigure(character: CharacterDto) {
  dialog.showDialogComponent(CharacterConfigDialog, () => {}, { character });
}

function onDelete(character: CharacterDto) {
  dialog.showDialog(
    'Attention',
    `Supprimer le personnage '${character.name}' ?`,
    'Confirmer et supprimer',
    async () => {
      await characterStore.deleteCharacter(character.id, campaignStore.currentCampaignId as string);
    },
    `Suppression de ${character.name}...`,
  );
}
</script>
