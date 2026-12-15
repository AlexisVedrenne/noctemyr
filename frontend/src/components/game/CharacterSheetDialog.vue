<template>
  <!-- ═══ MODE PAGE (mobile inline, pas de q-dialog) ═══ -->
  <div v-if="props.page" style="height:100%;display:flex;flex-direction:column;">
    <div class="sheet-page">
      <SheetCompactHeader :name="displayName" :portrait-url="portraitUrl" />
      <SheetCombatStrip :in-combat="!!inCombat" :is-my-turn="!!isMyTurn" :target="target ?? null" />
      <SheetBody v-bind="bodyProps" scroll-class="panel-scroll" />
    </div>
  </div>

  <!-- ═══ MODE DIALOG / PANEL (desktop) ═══ -->
  <q-dialog
    v-else
    :model-value="props.modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    @hide="emit('update:modelValue', false)"
    :position="isPanel ? 'left' : 'standard'"
    seamless
    :transition-show="isPanel ? 'slide-right' : undefined"
    :transition-hide="isPanel ? 'slide-left' : undefined"
  >
    <div :class="isPanel ? 'sheet-panel' : 'sheet-card'" :style="isPanel ? {} : dragStyle">

      <!-- MODE LEFT (panneau combat) : header compact -->
      <template v-if="isPanel">
        <SheetCompactHeader :name="displayName" :portrait-url="portraitUrl" closable @close="close" />
        <SheetCombatStrip :in-combat="!!inCombat" :is-my-turn="!!isMyTurn" :target="target ?? null" />
      </template>

      <!-- MODE STANDARD : header DA, déplaçable -->
      <template v-else>
        <div class="header-bar" />
        <div class="dialog-header" @mousedown="startDrag">
          <div class="header-icon">
            <q-img v-if="portraitUrl" :src="portraitUrl" fit="cover" style="width: 32px; height: 32px; border-radius: 8px;" />
            <q-icon v-else name="mdi-account" size="16px" color="primary" />
          </div>
          <div class="header-info">
            <div class="header-title">{{ displayName }}</div>
            <div v-if="character.type?.name" class="header-subtitle">{{ character.type.name }}</div>
          </div>
          <div v-if="character.owner" class="owner-badge">
            <q-icon name="mdi-account-outline" size="11px" />
            {{ character.owner.pseudo || character.owner.firstName || t('game.characterSheet.ownerFallback') }}
          </div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" :aria-label="t('common.close')" @mousedown.stop @click="close" />
        </div>
      </template>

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
/* ═══ MODE STANDARD — DA dark glass ═══ */
.sheet-card {
  width: 520px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

/* ═══ MODE PAGE (mobile plein écran) ═══ */
.sheet-page {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 30, 0.97);
  overflow: hidden;
  color: #EEF2FF;
}

/* ═══ MODE LEFT (panneau combat) — dark indigo ═══ */
.sheet-panel {
  width: 360px;
  max-width: 95vw;
  /* Combat side panel: under the HUD bar (52 px), right of the tool dock (12 + 52 + 12 px),
     above the party frames of the bottom row. */
  margin: 64px 0 0 70px;
  /* top of the screen, not centred: the party frames stay visible under it */
  align-self: flex-start;
  height: calc(100vh - 64px - 220px);
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 30, 0.97);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: 8px;
  overflow: hidden;
  color: #EEF2FF;
}

/* ═══ Gradient bar signature ═══ */
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

/* ═══ Dialog header standard ═══ */
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
}
.dialog-header:active { cursor: grabbing; }
.header-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}
.header-info {
  flex: 1;
  min-width: 0;
}
.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}
.header-subtitle {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.55);
  margin-top: 2px;
}
.owner-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #FBBF24;
  background: rgba(251, 191, 36, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.20);
  border-radius: 20px;
  padding: 2px 8px;
  flex-shrink: 0;
}
</style>
