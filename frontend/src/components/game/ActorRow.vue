<template>
  <div
    class="actor-item"
    :style="{ paddingLeft: `${12 + depth * 14}px` }"
    draggable="true"
    @dragstart="onDragStart"
    @dblclick="onConfigure"
  >
    <q-tooltip :delay="900" anchor="top middle" self="bottom middle">{{ t('game.actorRow.rowHint') }}</q-tooltip>

    <!-- Avatar -->
    <div class="actor-avatar">
      <img
        v-if="character.mediaFileId"
        :src="mediaUrl(character.mediaFileId, true)"
        alt=""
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
      <span v-if="shared" class="badge-shared">
        <q-icon :name="character.isSynced === false ? 'mdi-link-variant-off' : 'mdi-link-variant'" size="10px" />
        {{ t('game.actorRow.badgeShared') }}
        <q-tooltip>{{ sharedTooltip }}</q-tooltip>
      </span>
    </div>

    <!-- Actions (always visible, named) -->
    <div class="actor-actions" @click.stop @dblclick.stop>
      <button
        v-if="canSpawn"
        type="button"
        class="action-btn action-btn--primary"
        :aria-label="spawnLabel"
        @click="spawnOnStage"
      >
        <q-icon name="mdi-map-marker-plus" size="14px" />
        <q-tooltip>{{ spawnLabel }}</q-tooltip>
      </button>
      <button type="button" class="action-btn" :aria-label="t('character.item.configure')" @click="onConfigure">
        <q-icon name="mdi-cog-outline" size="14px" />
        <q-tooltip>{{ t('character.item.configure') }}</q-tooltip>
      </button>
      <button
        v-if="canDelete"
        type="button"
        class="action-btn action-btn--danger"
        :aria-label="deleteLabel"
        @click="onDelete"
      >
        <q-icon name="mdi-delete-outline" size="14px" />
        <q-tooltip>{{ deleteLabel }}</q-tooltip>
      </button>
      <button
        v-else
        type="button"
        class="action-btn action-btn--danger"
        :aria-label="t('game.actorRow.actionRemoveFromCampaign')"
        @click="onRemoveFromCampaign"
      >
        <q-icon name="mdi-link-variant-remove" size="14px" />
        <q-tooltip>{{ t('game.actorRow.actionRemoveFromCampaign') }}</q-tooltip>
      </button>
    </div>

    <q-menu context-menu>
      <div class="ctx-menu">
        <button
          v-if="canSpawn"
          v-close-popup
          type="button"
          class="ctx-item"
          @click="spawnOnStage"
        >
          <q-icon name="mdi-map-marker-plus" size="14px" />
          {{ spawnLabel }}
        </button>
        <button v-close-popup type="button" class="ctx-item" @click="onConfigure">
          <q-icon name="mdi-cog-outline" size="14px" />
          {{ t('character.item.configure') }}
        </button>
        <button
          v-if="character.folderId"
          v-close-popup
          type="button"
          class="ctx-item"
          @click="removeFromFolder"
        >
          <q-icon name="mdi-folder-remove-outline" size="14px" />
          {{ t('game.actorRow.actionRemoveFolder') }}
        </button>
        <div class="ctx-divider" />
        <button v-if="shared" v-close-popup type="button" class="ctx-item ctx-item--danger" @click="onRemoveFromCampaign">
          <q-icon name="mdi-link-variant-remove" size="14px" />
          {{ t('game.actorRow.actionRemoveFromCampaign') }}
        </button>
        <button v-if="canDelete" v-close-popup type="button" class="ctx-item ctx-item--danger" @click="onDelete">
          <q-icon name="mdi-delete-outline" size="14px" />
          {{ deleteLabel }}
        </button>
      </div>
    </q-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Dialog } from 'quasar';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import dialog from 'src/plugin/dialog';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();

const props = withDefaults(defineProps<{ character: CharacterDto; depth?: number }>(), { depth: 0 });

const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mapStore = MapStore();
const tokenStore = TokenStore();

const currentStage = computed(() => mapStore.currentStage);

const tokensOnStage = computed(() => {
  if (!currentStage.value?.id) return 0;
  return tokenStore.getTokensByStage(currentStage.value.id).filter((tk) => tk.character?.id === props.character.id).length;
});
const isOnStage = computed(() => tokensOnStage.value > 0);
// ── Shared across the campaigns of the world ──
const campaigns = computed(() => props.character.campaigns ?? []);
const shared = computed(() => campaigns.value.length > 1);
const otherCampaigns = computed(() =>
  campaigns.value.filter((c) => c.id !== campaignStore.currentCampaignId).map((c) => c.name),
);
// Deleting everywhere is for the GM of its origin campaign; elsewhere it is only taken out.
const isOrigin = computed(() =>
  !shared.value || campaigns.value.some((c) => c.isOrigin && c.id === campaignStore.currentCampaignId),
);
const canDelete = computed(() => isOrigin.value);
const deleteLabel = computed(() => (shared.value ? t('game.actorRow.actionDeleteEverywhere') : t('character.item.delete')));
const sharedTooltip = computed(() => {
  const where = t('game.actorRow.sharedWith', { campaigns: otherCampaigns.value.join(', ') });
  return props.character.isSynced === false ? `${where} · ${t('game.actorRow.unsynced')}` : where;
});
// A character whose tokens each have their own sheet (goblins) can be placed again and again.
const ownSheets = computed(() => props.character.tokensShareSheet === false);
const canSpawn = computed(() => !!currentStage.value && (!isOnStage.value || ownSheets.value));
const spawnLabel = computed(() =>
  isOnStage.value ? t('game.actorRow.actionSpawnAnother') : t('game.actorRow.actionSpawn'),
);

async function spawnOnStage() {
  const stage = currentStage.value;
  if (!stage?.id) return;
  // Centre of the level; another token of the same character goes one cell further right.
  const grid = mapStore.gridSize;
  const cx = Math.floor((stage.width ?? 500) / 2) + tokensOnStage.value * grid;
  const cy = Math.floor((stage.height ?? 500) / 2);
  await tokenStore.createToken(props.character.id, stage.id, {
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
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId) await characterStore.moveToFolder(props.character, null, campaignId);
}

function onRemoveFromCampaign() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.actorRow.removeTitle'),
      message: t('game.actorRow.removeMsg', { name: props.character.name, campaigns: otherCampaigns.value.join(', ') }),
      confirmLabel: t('game.actorRow.removeBtn'),
      consequences: [t('game.actorRow.removeTokens'), t('game.actorRow.removeEncounters')],
    },
  }).onOk(() => {
    void characterStore.removeFromCampaign(props.character.id, campaignId);
  });
}
function onDelete() {
  const player = props.character.owner?.pseudo;
  const allCampaigns = campaigns.value.map((c) => c.name).join(', ');
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('character.item.deleteTitle'),
      message: shared.value
        ? t('game.actorRow.deleteEverywhereMsg', { name: props.character.name, campaigns: allCampaigns })
        : player
          ? t('character.item.deleteMsgPlayer', { name: props.character.name, player })
          : t('character.item.deleteMsg', { name: props.character.name }),
      confirmLabel: t('character.item.deleteBtn'),
      consequences: [t('character.item.deleteTokens'), t('character.item.deleteSheet'), t('character.item.deleteImages')],
      // A player's character, or one shared by several campaigns: the name is typed to confirm.
      confirmName: player || shared.value ? props.character.name : '',
    },
  }).onOk(() => {
    void characterStore.deleteCharacter(props.character.id, campaignStore.currentCampaignId as string);
  });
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
  color: rgba(199, 210, 254, 0.75);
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

.badge-shared {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  color: #FDE68A;
  background: rgba(245, 158, 11, 0.10);
  border: 1px solid rgba(245, 158, 11, 0.30);
  border-radius: 6px;
  padding: 1px 5px;
}
.badge-type {
  display: inline-flex;
  align-items: center;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  color: #C7D2FE;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(167, 139, 250, 0.15);
  border-radius: 6px;
  padding: 1px 5px;
}

.actor-actions {
  display: flex;
  align-items: center;
  gap: 1px;
  flex-shrink: 0;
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
  color: #A5B4FC;
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.action-btn:hover { background: rgba(99, 102, 241, 0.15); color: #C7D2FE; }
.action-btn--primary { color: #A5B4FC; }
.action-btn--primary:hover { background: rgba(99, 102, 241, 0.20); color: #C7D2FE; }
.action-btn--danger { color: #FCA5A5; }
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

.actor-actions .action-btn:focus-visible,
.ctx-item:focus-visible {
  outline: 2px solid #A5B4FC;
  outline-offset: 1px;
}
</style>
