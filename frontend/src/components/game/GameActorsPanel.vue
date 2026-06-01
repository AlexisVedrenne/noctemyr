<template>
  <div class="actors-panel">

    <!-- Toolbar -->
    <div class="panel-toolbar">
      <div class="search-wrapper">
        <q-icon name="mdi-magnify" size="16px" class="search-icon" />
        <input
          v-model="search"
          class="search-input"
          placeholder="Rechercher un acteur…"
        />
        <button v-if="search" class="search-clear" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <button class="btn-create" @click="onCreateCharacter">
        <q-icon name="mdi-plus" size="16px" />
        <span>Acteur</span>
        <q-tooltip>Nouveau personnage</q-tooltip>
      </button>
    </div>

    <!-- Filtres type -->
    <div class="type-filters">
      <button
        class="type-chip"
        :class="{ 'type-chip--active': selectedType === null }"
        @click="selectedType = null"
      >Tous</button>
      <button
        v-for="t in characterTypeStore.getCharacterTypes"
        :key="t.id"
        class="type-chip"
        :class="{ 'type-chip--active': selectedType === t.id }"
        @click="selectedType = selectedType === t.id ? null : t.id"
      >{{ t.name }}</button>
    </div>

    <div class="section-divider" />

    <!-- Liste -->
    <div class="actors-list">

      <div v-if="filteredCharacters.length === 0" class="empty-state">
        <q-icon name="mdi-account-off-outline" size="28px" class="empty-icon" />
        <div class="empty-text">Aucun personnage</div>
        <div class="empty-sub">Créez un acteur ou affinez le filtre</div>
      </div>

      <div
        v-for="character in filteredCharacters"
        :key="character.id"
        class="actor-item"
        draggable="true"
        @dragstart="onDragStart($event, character)"
        @dblclick="onConfigure(character)"
      >
        <!-- Avatar -->
        <div class="actor-avatar">
          <img
            v-if="character.mediaFileId"
            :src="`${apiBase}/media/file/${character.mediaFileId}?thumbnail=true`"
            class="avatar-img"
          />
          <q-icon v-else name="mdi-account" size="18px" class="avatar-icon" />
        </div>

        <!-- Info -->
        <div class="actor-info">
          <div class="actor-name">{{ character.name }}</div>
          <div class="actor-owner">{{ character.owner?.pseudo || 'Sans joueur' }}</div>
        </div>

        <!-- Badges -->
        <div class="actor-badges">
          <span v-if="isOnStage(character.id)" class="badge-stage">
            <q-icon name="mdi-map-marker" size="10px" />
            Scène
          </span>
          <span v-if="character.type?.name" class="badge-type">
            {{ character.type.name }}
          </span>
        </div>

        <!-- Actions hover -->
        <div class="actor-actions" @click.stop>
          <button
            v-if="!isOnStage(character.id) && currentStage"
            class="action-btn action-btn--primary"
            @click="spawnOnStage(character.id)"
          >
            <q-icon name="mdi-map-marker-plus" size="14px" />
            <q-tooltip>Placer sur la scène</q-tooltip>
          </button>
          <button class="action-btn" @click="onConfigure(character)">
            <q-icon name="mdi-cog-outline" size="14px" />
            <q-tooltip>Configurer</q-tooltip>
          </button>
          <button class="action-btn action-btn--danger" @click="onDelete(character)">
            <q-icon name="mdi-delete-outline" size="14px" />
            <q-tooltip>Supprimer</q-tooltip>
          </button>
        </div>

        <!-- Drag hint -->
        <q-icon name="mdi-drag-vertical" size="14px" class="drag-handle" />

        <q-menu context-menu>
          <div class="ctx-menu">
            <button
              v-if="!isOnStage(character.id) && currentStage"
              class="ctx-item"
              @click="spawnOnStage(character.id)"
            >
              <q-icon name="mdi-map-marker-plus" size="14px" />
              Placer sur la scène
            </button>
            <button class="ctx-item" @click="onConfigure(character)">
              <q-icon name="mdi-cog-outline" size="14px" />
              Configurer
            </button>
            <div class="ctx-divider" />
            <button class="ctx-item ctx-item--danger" @click="onDelete(character)">
              <q-icon name="mdi-delete-outline" size="14px" />
              Supprimer
            </button>
          </div>
        </q-menu>
      </div>

    </div>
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

<style scoped>
/* ─── Panel ──────────────────────────────────────────── */
.actors-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* ─── Toolbar ────────────────────────────────────────── */
.panel-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 12px 10px;
}

.search-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 8px;
  padding: 6px 10px;
  transition: border-color 150ms;
}
.search-wrapper:focus-within {
  border-color: rgba(99, 102, 241, 0.55);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}
.search-icon { color: rgba(165, 180, 252, 0.45); flex-shrink: 0; }
.search-input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #EEF2FF;
  min-width: 0;
}
.search-input::placeholder { color: rgba(165, 180, 252, 0.30); }
.search-clear {
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.40);
  display: flex;
  align-items: center;
  padding: 0;
  transition: color 120ms;
}
.search-clear:hover { color: rgba(165, 180, 252, 0.80); }

.btn-create {
  display: flex;
  align-items: center;
  gap: 5px;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 10px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
  transition: box-shadow 150ms, transform 150ms;
  white-space: nowrap;
}
.btn-create:hover {
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.50);
  transform: translateY(-1px);
}

/* ─── Type filters ───────────────────────────────────── */
.type-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 0 12px 10px;
}

.type-chip {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: transparent;
  color: rgba(165, 180, 252, 0.50);
  cursor: pointer;
  transition: background 120ms, border-color 120ms, color 120ms;
}
.type-chip:hover {
  background: rgba(99, 102, 241, 0.10);
  color: rgba(165, 180, 252, 0.80);
  border-color: rgba(167, 139, 250, 0.30);
}
.type-chip--active {
  background: rgba(99, 102, 241, 0.18);
  border-color: rgba(99, 102, 241, 0.50);
  color: #818CF8;
}

/* ─── Divider ────────────────────────────────────────── */
.section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
}

/* ─── Actors list ────────────────────────────────────── */
.actors-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px 0 8px;
}

.actors-list::-webkit-scrollbar { width: 4px; }
.actors-list::-webkit-scrollbar-track { background: transparent; }
.actors-list::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}

/* ─── Empty state ────────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 20px;
  text-align: center;
}
.empty-icon { color: rgba(165, 180, 252, 0.20); }
.empty-text {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: rgba(238, 242, 255, 0.50);
}
.empty-sub {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.35);
}

/* ─── Actor item ─────────────────────────────────────── */
.actor-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 10px 7px 12px;
  cursor: grab;
  transition: background 120ms;
  position: relative;
}
.actor-item:hover { background: rgba(99, 102, 241, 0.08); }
.actor-item:active { cursor: grabbing; }

.actor-avatar {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  overflow: hidden;
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(167, 139, 250, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.avatar-img { width: 100%; height: 100%; object-fit: cover; }
.avatar-icon { color: rgba(165, 180, 252, 0.40); }

.actor-info { flex: 1; min-width: 0; }
.actor-name {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.actor-owner {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.45);
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actor-badges {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  flex-shrink: 0;
}

.badge-stage {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  color: #34D399;
  background: rgba(52, 211, 153, 0.10);
  border: 1px solid rgba(52, 211, 153, 0.22);
  border-radius: 6px;
  padding: 1px 5px;
}

.badge-type {
  display: inline-flex;
  align-items: center;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  color: rgba(165, 180, 252, 0.55);
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(167, 139, 250, 0.15);
  border-radius: 6px;
  padding: 1px 5px;
}

/* Drag handle */
.drag-handle {
  color: rgba(165, 180, 252, 0.18);
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 120ms;
}
.actor-item:hover .drag-handle { opacity: 1; }

/* Actions hover */
.actor-actions {
  display: flex;
  align-items: center;
  gap: 1px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms;
  flex-shrink: 0;
}
.actor-item:hover .actor-actions {
  opacity: 1;
  pointer-events: auto;
}

/* ─── Action buttons ─────────────────────────────────── */
.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(165, 180, 252, 0.50);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.action-btn:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }
.action-btn--primary { color: rgba(99, 102, 241, 0.70); }
.action-btn--primary:hover { background: rgba(99, 102, 241, 0.20); color: #818CF8; }
.action-btn--danger { color: rgba(248, 113, 113, 0.50); }
.action-btn--danger:hover { background: rgba(239, 68, 68, 0.15); color: #F87171; }

/* ─── Context menu ───────────────────────────────────── */
.ctx-menu {
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  padding: 4px;
  min-width: 180px;
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: 7px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.ctx-item:hover { background: rgba(99, 102, 241, 0.15); color: #EEF2FF; }
.ctx-item--danger { color: rgba(248, 113, 113, 0.70); }
.ctx-item--danger:hover { background: rgba(239, 68, 68, 0.12); color: #F87171; }
.ctx-divider { height: 1px; background: rgba(167, 139, 250, 0.10); margin: 4px 6px; }
</style>
