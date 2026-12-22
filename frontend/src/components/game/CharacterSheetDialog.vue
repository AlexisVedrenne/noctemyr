<template>
  <!-- ═══ MODE PAGE (mobile inline, pas de q-dialog) ═══ -->
  <div v-if="props.page" class="sheet-page">
    <SheetCompactHeader :name="displayName" :portrait-url="portraitUrl" :subtitle="subtitle" :color="ownerColor" />
    <SheetCombatStrip :in-combat="!!inCombat" :is-my-turn="!!isMyTurn" :target="target ?? null" />
    <SheetBody v-bind="bodyProps" scroll-class="panel-scroll" />
  </div>

  <!-- ═══ MODE DIALOG / PANEL (desktop) ═══ -->
  <q-dialog
    v-else
    :model-value="props.modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    @hide="emit('update:modelValue', false)"
    :position="isPanel ? 'left' : 'standard'"
    :seamless="!modal"
    :transition-show="isPanel ? 'slide-right' : undefined"
    :transition-hide="isPanel ? 'slide-left' : undefined"
  >
    <div
      :class="isPanel ? 'sheet-panel' : 'sheet-card'"
      :style="isPanel ? {} : dragStyle"
      :data-resizable-card="isPanel ? undefined : ''"
      role="dialog"
      :aria-labelledby="titleId"
    >
      <!-- Window: moved by its head (position kept). Combat panel: fixed on the left. -->
      <SheetCompactHeader
        :name="displayName"
        :portrait-url="portraitUrl"
        :subtitle="subtitle"
        :color="ownerColor"
        :title-id="titleId"
        :draggable="!isPanel"
        closable
        @drag="startDrag"
        @close="close"
      />
      <SheetCombatStrip v-if="isPanel" :in-combat="!!inCombat" :is-my-turn="!!isMyTurn" :target="target ?? null" />

      <SheetBody v-bind="bodyProps" :scroll-class="isPanel || sized ? 'panel-scroll' : 'dialog-scroll'" @give-started="close" />

      <!-- Window: stretched by its sides and corners (size kept on the device, double click = back to its size) -->
      <template v-if="!isPanel">
        <span
          v-for="edge in RESIZE_EDGES"
          :key="edge"
          class="sheet-resize"
          :class="`sheet-resize--${edge}`"
          :title="t('game.characterSheet.resizeHint')"
          aria-hidden="true"
          @pointerdown="startResize(edge, $event)"
          @dblclick="resetSize"
        />
      </template>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto, TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import { useDraggableCard, type ResizeEdge } from 'src/composables/useDraggableCard';
import { mediaUrl } from 'src/utils/mediaUrl';
import { tokenLabel } from 'src/utils/tokenLabel';
import { TokenStore } from 'src/stores/token';
import { CampaignStore } from 'src/stores/campaign';
import SheetCompactHeader from './sheet/SheetCompactHeader.vue';
import SheetCombatStrip from './sheet/SheetCombatStrip.vue';
import SheetBody from './sheet/SheetBody.vue';

/**
 * Character sheet + inventory in three modes: draggable dialog (standard), combat side panel
 * (position "left") or inline page (mobile, `page`).
 */
const props = defineProps<{
  character: CharacterDto | CharacterLightDto;
  // Token dont on montre la fiche : sa copie propre si le perso n'est pas lié.
  token?: TokenDto | null;
  isMJ: boolean;
  currentUserId: string | null;
  campaignCharacters: CharacterDto[];
  gameSystemKey?: string | null;
  campaignId?: string | null;
  // v-model / side-panel support
  modelValue?: boolean;
  position?: 'standard' | 'left';
  page?: boolean;
  inCombat?: boolean;
  isMyTurn?: boolean;
  target?: CombatTarget | null;
  /** Tab shown first: "inventory" from the HUD's inventory button. */
  startTab?: 'sheet' | 'inventory';
  /**
   * Opened from a modal window (character configuration): modal too, else the window below keeps
   * the focus and nothing can be typed in the sheet.
   */
  modal?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [v: boolean] }>();
const { t } = useI18n();
const { canEditCharacters } = useCampaignPermissions();
const { style: dragStyle, sized, startDrag, startResize, resetSize } = useDraggableCard('noctaris:sheet-dialog-pos');
const RESIZE_EDGES: ResizeEdge[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

const isPanel = computed(() => props.position === 'left');
const tokenStore = TokenStore();

// "Gobelin 2" when the character has several tokens on the level: which sheet is shown.
const displayName = computed(() => {
  const tk = props.token;
  if (!tk) return props.character.name;
  return tokenLabel(tk, tokenStore.getTokensByStage(tk.stageId)) || props.character.name;
});

// Escape closes the sheet (a seamless dialog: Quasar leaves the key alone), unless a list or a
// dialog opened from it has it.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || props.page || !props.modelValue) return;
  if (document.querySelector('.q-menu, .q-dialog--modal')) return;
  e.preventDefault();
  e.stopPropagation();
  close();
}
onMounted(() => window.addEventListener('keydown', onKeydown, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));

const titleId = `sheet-${Math.random().toString(36).slice(2, 8)}`;
// Head: "type · player", the portrait ringed with the player's colour (members of the campaign).
const campaignStore = CampaignStore();
const ownerColor = computed(() => {
  const id = props.character.owner?.id;
  return id ? ((campaignStore.currentPlayers ?? []) as { id: string; color?: string | null }[]).find((p) => p.id === id)?.color ?? null : null;
});
const subtitle = computed(() => {
  const owner = props.character.owner;
  const who = owner ? owner.pseudo || owner.firstName || t('game.characterSheet.ownerFallback') : null;
  return [props.character.type?.name, who].filter(Boolean).join(' · ');
});

const portraitUrl = computed(() => {
  const id = props.character.mediaFileId;
  return id ? mediaUrl(id, true) : null;
});

const isOwner = computed(() => props.character.owner?.id === props.currentUserId);
const canEdit = computed(() => {
  if (props.isMJ) return true;
  if (!isOwner.value) return false;
  return canEditCharacters();
});
// The inventory is not covered by the "players edit their sheets" setting: the owner keeps it.
const canEditInventory = computed(() => props.isMJ || isOwner.value);
const sheetLocked = computed(() => !props.isMJ && isOwner.value && !canEditCharacters());

const bodyProps = computed(() => ({
  character: props.character,
  token: props.token ?? null,
  gameSystemKey: props.gameSystemKey ?? null,
  campaignId: props.campaignId ?? (props.character as CharacterDto).campaign?.id ?? null,
  inCombat: !!props.inCombat,
  target: props.target ?? null,
  canEdit: canEdit.value,
  canEditInventory: canEditInventory.value,
  sheetLocked: sheetLocked.value,
  canGive: props.campaignCharacters.length > 1,
  startTab: props.startTab,
}));

function close() {
  emit('update:modelValue', false);
}
</script>

<style scoped>
/* "Le Seuil" night: opaque (never a blur over the map), gold thread, the same in the three modes. */
.sheet-card,
.sheet-panel,
.sheet-page {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0A1630;
  color: #F3F5FA;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
}
.sheet-card {
  position: relative;
  width: 540px;
  max-width: 96vw;
  max-height: 90vh;
  border: 1px solid #B38D00;
  border-radius: 8px;
  box-shadow: 0 32px 80px rgba(0, 0, 0, 0.65);
}

/* Sides and corners to stretch the window: thin invisible strips, the corners marked in gold on hover */
.sheet-resize { position: absolute; z-index: 5; touch-action: none; }
.sheet-resize--n, .sheet-resize--s { left: 14px; right: 14px; height: 7px; cursor: ns-resize; }
.sheet-resize--e, .sheet-resize--w { top: 14px; bottom: 14px; width: 7px; cursor: ew-resize; }
.sheet-resize--n { top: 0; }
.sheet-resize--s { bottom: 0; }
.sheet-resize--e { right: 0; }
.sheet-resize--w { left: 0; }
.sheet-resize--nw, .sheet-resize--ne, .sheet-resize--sw, .sheet-resize--se { width: 16px; height: 16px; }
.sheet-resize--nw { top: 0; left: 0; cursor: nwse-resize; }
.sheet-resize--se { bottom: 0; right: 0; cursor: nwse-resize; }
.sheet-resize--ne { top: 0; right: 0; cursor: nesw-resize; }
.sheet-resize--sw { bottom: 0; left: 0; cursor: nesw-resize; }
.sheet-resize--se::after {
  content: ''; position: absolute; right: 3px; bottom: 3px; width: 8px; height: 8px;
  border-right: 2px solid rgba(253, 200, 0, 0.45); border-bottom: 2px solid rgba(253, 200, 0, 0.45); border-bottom-right-radius: 3px;
}
.sheet-resize--nw:hover::after, .sheet-resize--ne:hover::after, .sheet-resize--sw:hover::after, .sheet-resize--se:hover::after {
  content: ''; position: absolute; inset: 3px; border-color: #FDC800; border-style: solid; border-width: 0;
}
.sheet-resize--nw:hover::after { border-top-width: 2px; border-left-width: 2px; }
.sheet-resize--ne:hover::after { border-top-width: 2px; border-right-width: 2px; }
.sheet-resize--sw:hover::after { border-bottom-width: 2px; border-left-width: 2px; }
.sheet-resize--se:hover::after { border-bottom-width: 2px; border-right-width: 2px; width: auto; height: auto; right: 3px; bottom: 3px; }
@media (pointer: coarse) {
  .sheet-resize--nw, .sheet-resize--ne, .sheet-resize--sw, .sheet-resize--se { width: 28px; height: 28px; }
  .sheet-resize--n, .sheet-resize--s { height: 12px; }
  .sheet-resize--e, .sheet-resize--w { width: 12px; }
}

/* MODE PAGE (mobile, full screen) */
.sheet-page { width: 100%; height: 100%; }

/* MODE LEFT (combat panel) */
.sheet-panel {
  width: 360px;
  max-width: 95vw;
  /* Combat side panel: under the HUD bar (52 px), right of the tool dock (12 + 52 + 12 px),
     above the party frames of the bottom row. */
  margin: 64px 0 0 70px;
  /* top of the screen, not centred: the party frames stay visible under it */
  align-self: flex-start;
  height: calc(100vh - 64px - 220px);
  border: 1px solid rgba(253, 200, 0, 0.18);
  border-radius: 8px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
}
</style>
