<template>
  <div
    class="actor-item"
    :style="{ paddingLeft: `${12 + depth * 14}px` }"
    draggable="true"
    @dragstart="onDragStart"
    @dblclick="onConfigure"
  >
    <!-- Avatar -->
    <div class="actor-avatar">
      <img
        v-if="character.mediaFileId"
        :src="mediaUrl(character.mediaFileId, true)"
        class="avatar-img"
      />
      <q-icon v-else name="mdi-account" size="18px" class="avatar-icon" />
    </div>

    <!-- Info -->
    <div class="actor-info">
      <div class="actor-name">{{ character.name }}</div>
      <div class="actor-owner">{{ character.owner?.pseudo || t('game.actorRow.noPlayer') }}</div>
    </div>

    <!-- Badges -->
    <div class="actor-badges">
      <span v-if="isOnStage" class="badge-stage">
        <q-icon name="mdi-map-marker" size="10px" />
        {{ t('game.actorRow.badgeStage') }}
      </span>
      <span v-if="character.type?.name" class="badge-type">
        {{ character.type.name }}
      </span>
    </div>

    <!-- Actions hover -->
    <div class="actor-actions" @click.stop>
      <button
        v-if="!isOnStage && currentStage"
        class="action-btn action-btn--primary"
        @click="spawnOnStage"
      >
        <q-icon name="mdi-map-marker-plus" size="14px" />
        <q-tooltip>{{ t('game.actorRow.actionSpawn') }}</q-tooltip>
      </button>
      <button class="action-btn" @click="onConfigure">
        <q-icon name="mdi-cog-outline" size="14px" />
        <q-tooltip>{{ t('character.item.configure') }}</q-tooltip>
      </button>
      <button class="action-btn action-btn--danger" @click="onDelete">
        <q-icon name="mdi-delete-outline" size="14px" />
        <q-tooltip>{{ t('character.item.delete') }}</q-tooltip>
      </button>
    </div>

    <!-- Drag hint -->
    <q-icon name="mdi-drag-vertical" size="14px" class="drag-handle" />

    <q-menu context-menu>
      <div class="ctx-menu">
        <button
          v-if="!isOnStage && currentStage"
          class="ctx-item"
          @click="spawnOnStage"
        >
          <q-icon name="mdi-map-marker-plus" size="14px" />
          {{ t('game.actorRow.actionSpawn') }}
        </button>
        <button class="ctx-item" @click="onConfigure">
          <q-icon name="mdi-cog-outline" size="14px" />
          {{ t('character.item.configure') }}
        </button>
        <button
          v-if="character.folderId"
          class="ctx-item"
          @click="removeFromFolder"
        >
          <q-icon name="mdi-folder-remove-outline" size="14px" />
          {{ t('game.actorRow.actionRemoveFolder') }}
        </button>
        <div class="ctx-divider" />
        <button class="ctx-item ctx-item--danger" @click="onDelete">
          <q-icon name="mdi-delete-outline" size="14px" />
          {{ t('character.item.delete') }}
        </button>
      </div>
    </q-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import dialog from 'src/plugin/dialog';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();

const props = withDefaults(defineProps<{ character: CharacterDto; depth?: number }>(), { depth: 0 });

const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mapStore = MapStore();
const tokenStore = TokenStore();

const currentStage = computed(() => mapStore.currentStage);

const isOnStage = computed(() => {
  if (!currentStage.value?.id) return false;
  const tokens = tokenStore.getTokensByStage(currentStage.value.id);
  return tokens.some((t) => t.character?.id === props.character.id);
});

async function spawnOnStage() {
  if (!currentStage.value?.id) return;
  const cx = Math.floor((currentStage.value.width ?? 500) / 2);
  const cy = Math.floor((currentStage.value.height ?? 500) / 2);
  await tokenStore.createToken(props.character.id, currentStage.value.id, {
    positionX: cx,
    positionY: cy,
    rotation: 0,
  });
}

function onDragStart(e: DragEvent) {
  if (!e.dataTransfer) return;
  e.dataTransfer.setData('application/x-noctaris-character', JSON.stringify({ id: props.character.id }));
  e.dataTransfer.effectAllowed = 'copy';
}

function onConfigure() {
  dialog.showDialogComponent(CharacterConfigDialog, () => {}, { character: props.character });
}

async function removeFromFolder() {
  await characterStore.updateCharacter(
    { ...props.character, folderId: null } as CharacterDto,
    campaignStore.currentCampaignId as string,
  );
}

function onDelete() {
  dialog.showDialog(
    t('character.item.deleteConfirmTitle'),
    t('character.item.deleteConfirmMsg', { name: props.character.name }),
    t('character.item.deleteConfirmBtn'),
    async () => {
      await characterStore.deleteCharacter(props.character.id, campaignStore.currentCampaignId as string);
    },
    t('character.item.deletingMsg'),
  );
}
</script>

<style scoped>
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

.drag-handle {
  color: rgba(165, 180, 252, 0.18);
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 120ms;
}
.actor-item:hover .drag-handle { opacity: 1; }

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
