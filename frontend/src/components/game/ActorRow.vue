<template>
  <div
    class="ar"
    :style="{ paddingLeft: `${8 + depth * 14}px`, '--c': ownerColor }"
    draggable="true"
    @dragstart="onDragStart"
    @dblclick="onConfigure"
  >
    <q-tooltip class="sg-pop" :delay="900" anchor="top middle" self="bottom middle">{{ t('game.actorRow.rowHint') }}</q-tooltip>

    <span class="ar-p" aria-hidden="true">
      <img v-if="character.mediaFileId" :src="mediaUrl(character.mediaFileId, true)" alt="" />
      <q-icon v-else name="mdi-account" size="18px" />
    </span>

    <span class="ar-text">
      <span class="ar-name">{{ character.name }}</span>
      <span class="ar-meta">
        {{ character.owner?.pseudo || t('game.actorRow.noPlayer') }}<template v-if="character.type?.name"> · {{ character.type.name }}</template>
      </span>
    </span>

    <span class="ar-badges">
      <span v-if="shared" class="ar-badge ar-badge--shared">
        <q-icon :name="character.isSynced === false ? 'mdi-link-variant-off' : 'mdi-link-variant'" size="11px" />{{ t('game.actorRow.badgeShared') }}
        <q-tooltip class="sg-pop">{{ sharedTooltip }}</q-tooltip>
      </span>
      <span v-if="isOnStage" class="ar-badge ar-badge--here">
        <q-icon name="mdi-map-marker" size="11px" />{{ t('game.actorRow.badgeStage') }}<template v-if="tokensOnStage > 1"> ×{{ tokensOnStage }}</template>
      </span>
    </span>

    <!-- Actions: on hover or keyboard focus (always on touch screens) -->
    <span class="ar-actions" @click.stop @dblclick.stop>
      <button v-if="canSpawn" type="button" class="ar-act" :aria-label="spawnLabel" @click="spawnOnStage">
        <q-icon name="mdi-map-marker-plus-outline" size="16px" />
        <q-tooltip class="sg-pop">{{ spawnLabel }}</q-tooltip>
      </button>
      <button type="button" class="ar-act" :aria-label="t('character.item.configure')" @click="onConfigure">
        <q-icon name="mdi-cog-outline" size="16px" />
        <q-tooltip class="sg-pop">{{ t('character.item.configure') }}</q-tooltip>
      </button>
      <button v-if="canDelete" type="button" class="ar-act ar-act--danger" :aria-label="deleteLabel" @click="onDelete">
        <q-icon name="mdi-delete-outline" size="16px" />
        <q-tooltip class="sg-pop">{{ deleteLabel }}</q-tooltip>
      </button>
      <button v-else type="button" class="ar-act ar-act--danger" :aria-label="t('game.actorRow.actionRemoveFromCampaign')" @click="onRemoveFromCampaign">
        <q-icon name="mdi-link-variant-remove" size="16px" />
        <q-tooltip class="sg-pop">{{ t('game.actorRow.actionRemoveFromCampaign') }}</q-tooltip>
      </button>
    </span>

    <q-menu context-menu class="sg-pop">
      <q-list dense style="min-width: 220px">
        <q-item v-if="canSpawn" v-close-popup clickable @click="spawnOnStage">
          <q-item-section avatar><q-icon name="mdi-map-marker-plus-outline" size="16px" /></q-item-section>
          <q-item-section>{{ spawnLabel }}</q-item-section>
        </q-item>
        <q-item v-close-popup clickable @click="onConfigure">
          <q-item-section avatar><q-icon name="mdi-cog-outline" size="16px" /></q-item-section>
          <q-item-section>{{ t('character.item.configure') }}</q-item-section>
        </q-item>
        <q-item v-if="character.folderId" v-close-popup clickable @click="removeFromFolder">
          <q-item-section avatar><q-icon name="mdi-folder-remove-outline" size="16px" /></q-item-section>
          <q-item-section>{{ t('game.actorRow.actionRemoveFolder') }}</q-item-section>
        </q-item>
        <q-separator />
        <q-item v-if="shared" v-close-popup clickable class="sg-danger" @click="onRemoveFromCampaign">
          <q-item-section avatar><q-icon name="mdi-link-variant-remove" size="16px" /></q-item-section>
          <q-item-section>{{ t('game.actorRow.actionRemoveFromCampaign') }}</q-item-section>
        </q-item>
        <q-item v-if="canDelete" v-close-popup clickable class="sg-danger" @click="onDelete">
          <q-item-section avatar><q-icon name="mdi-delete-outline" size="16px" /></q-item-section>
          <q-item-section>{{ deleteLabel }}</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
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

const $q = useQuasar();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mapStore = MapStore();
const tokenStore = TokenStore();

const currentStage = computed(() => mapStore.currentStage);
// Ring of the portrait: its player's colour (a character without a player: no colour).
const ownerColor = computed(() => {
  const id = props.character.owner?.id;
  return (id && campaignStore.currentPlayers.find((p) => p.id === id)?.color) || 'rgba(255, 255, 255, 0.16)';
});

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
  $q.dialog({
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
  $q.dialog({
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
.ar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 50px;
  padding: 6px 8px;
  border-radius: 6px;
  cursor: grab;
  transition: background 0.12s;
}
.ar:hover, .ar:focus-within { background: var(--night-2); }
.ar:active { cursor: grabbing; }

.ar-p {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 2px solid var(--c);
  border-radius: 50%;
  background: var(--night-0);
  color: var(--ink-muted);
}
.ar-p img { width: 100%; height: 100%; object-fit: cover; }

.ar-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.ar-name { font-family: var(--font-display); font-size: 1.02rem; line-height: 1.15; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ar-meta { font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ar-badges { flex-shrink: 0; display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }
.ar-badge { display: inline-flex; align-items: center; gap: 3px; padding: 0 6px; border-radius: 99px; font-size: 0.625rem; white-space: nowrap; }
.ar-badge--here { color: var(--gold); border: 1px solid var(--line); }
.ar-badge--shared { color: var(--info); border: 1px solid rgba(147, 184, 245, 0.35); }

/* Actions over the badges, shown on hover / keyboard focus */
.ar-actions {
  position: absolute;
  top: 50%;
  right: 6px;
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 6px;
  background: var(--night-2);
  box-shadow: -12px 0 12px var(--night-2);
  opacity: 0;
  pointer-events: none;
  transform: translate(4px, -50%);
  transition: opacity 0.12s var(--sg-ease), transform 0.12s var(--sg-ease);
}
.ar:hover .ar-actions, .ar:focus-within .ar-actions { opacity: 1; pointer-events: auto; transform: translate(0, -50%); }
.ar-act {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 0.12s, color 0.12s, transform 80ms var(--sg-ease);
}
.ar-act:hover { background: var(--night-1); color: var(--gold); }
.ar-act:active { transform: scale(0.92); }
.ar-act--danger:hover { color: var(--danger); }
.ar-act:focus-visible { outline: none; box-shadow: var(--sg-focus); }
/* Touch screens: no hover, the actions stay */
@media (hover: none) {
  .ar-actions { position: static; opacity: 1; pointer-events: auto; transform: none; box-shadow: none; background: none; }
  .ar-badges { display: none; }
}
</style>
