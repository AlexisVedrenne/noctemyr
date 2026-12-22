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

      <SheetBody v-bind="bodyProps" :scroll-class="isPanel ? 'panel-scroll' : 'dialog-scroll'" @give-started="close" />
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
import { useDraggableCard } from 'src/composables/useDraggableCard';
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
const { style: dragStyle, startDrag } = useDraggableCard('noctaris:sheet-dialog-pos');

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
  width: 540px;
  max-width: 96vw;
  max-height: 90vh;
  border: 1px solid #B38D00;
  border-radius: 8px;
  box-shadow: 0 32px 80px rgba(0, 0, 0, 0.65);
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
