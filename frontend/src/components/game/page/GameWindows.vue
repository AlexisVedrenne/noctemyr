<!-- Windows of the game: sheet, menus of a token, pins, lights, wall sound. -->
<template>
  <CharacterSheetDialog
    v-if="selectedToken?.character"
    v-model="sheetPanelOpen"
    :position="combatStore.hasActiveSession ? 'left' : 'standard'"
    :character="selectedToken.character"
    :token="selectedToken"
    :is-m-j="isMJ"
    :current-user-id="currentUserId"
    :campaign-characters="characterStore.getCharacters"
    :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
    :campaign-id="campaign.currentCampaignId ?? null"
    :in-combat="combatStore.hasActiveSession"
    :is-my-turn="isSelectedTokenTurn"
    :target="combatTarget"
    :start-tab="sheetStartTab"
  />

  <TokenRadialMenu
    v-if="radialMenu.token"
    :token="radialMenu.token"
    :position="radialMenu.position"
    :isMJ="isMJ"
    :currentUserId="currentUserId"
    :definitions="conditionStore.definitions"
    :label="tokenLabel(radialMenu.token, tokens)"
    :inCombat="combatStore.hasActiveSession"
    :conditionsOnly="!!radialMenu.conditionsOnly"
    @close="radialMenu.token = null"
    @addCondition="onAddCondition"
    @removeCondition="onRemoveCondition"
    @deleteToken="onRadialDeleteToken"
    @openSheet="onRadialOpenSheet"
    @openWardrobe="onOpenWardrobe"
    @openCombat="() => { activePanel = 'combat'; }"
    @configure="onConfigureToken"
    @toggleTorch="(id) => void toggleTorch(tokens.find((tk) => tk.id === id))"
  />

  <WardrobePanel
    v-if="wardrobeState.token"
    :characterId="wardrobeState.token.character!.id"
    :position="wardrobeState.position"
    :currentSkinId="wardrobeState.token.character?.tokenMediaFileId ?? undefined"
    @close="wardrobeState.token = null"
    @skinSet="onWardrobeSkinSet"
  />

  <MapPinViewer
    v-model="pinViewerOpen"
    :pin="viewingPin"
    :isMJ="isMJ"
    :currentUserId="currentUserId"
    :campaignCharacters="characterStore.getCharacters"
    :selectedCharacterId="selectedTokenCharacter?.id ?? null"
  />

  <MapPinEditor
    v-if="map.currentStage?.id"
    v-model="pinEditorOpen"
    :stageId="map.currentStage.id"
    :pin="editingPin"
    v-bind="pendingPinPos ? { initialPos: pendingPinPos } : {}"
    @created="onPinCreated"
    @updated="onPinUpdated"
  />

  <LightSourceDialog
    v-if="map.currentStage?.id"
    v-model="lightEditorOpen"
    :stageId="map.currentStage.id"
    :light="editingLight"
    :gridSize="GRID_SIZE"
    v-bind="pendingLightPos ? { initialPos: pendingLightPos } : {}"
    @created="lightEditorOpen = false; placingLight = false"
    @updated="lightEditorOpen = false"
    @deleted="lightEditorOpen = false"
  />

  <LightBatchDialog
    v-if="map.currentStage?.id && map.currentMapId"
    v-model="lightBatchOpen"
    :mapId="map.currentMapId"
    :stageId="map.currentStage.id"
    :stages="map.sortedStages"
  />

  <WallSoundDialog
    v-model="wallSoundDialogOpen"
    :wall="wallSoundDialogWall"
    @updateSound="(wallId, preset) => { const stageId = map.currentStage?.id; if (stageId) void wallStore.updateWallSound(stageId, wallId, preset); }"
  />
</template>

<script setup lang="ts">
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { ConditionStore } from 'src/stores/condition';
import { CombatStore } from 'src/stores/combat';
import { WallStore } from 'src/stores/wall';
import { tokenLabel } from 'src/utils/tokenLabel';
import { injectGamePage } from 'src/composables/game/page/gamePageContext';
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import TokenRadialMenu from 'src/components/game/map/TokenRadialMenu.vue';
import WardrobePanel from 'src/components/game/sheet/WardrobePanel.vue';
import MapPinEditor from 'src/components/game/pins/MapPinEditor.vue';
import MapPinViewer from 'src/components/game/pins/MapPinViewer.vue';
import LightSourceDialog from 'src/components/game/lights/LightSourceDialog.vue';
import LightBatchDialog from 'src/components/game/lights/LightBatchDialog.vue';
import WallSoundDialog from 'src/components/game/map/WallSoundDialog.vue';

const map = MapStore();
const campaign = CampaignStore();
const characterStore = CharacterStore();
const conditionStore = ConditionStore();
const combatStore = CombatStore();
const wallStore = WallStore();
const {
  isMJ, currentUserId, sheetStartTab, tokens, activePanel, GRID_SIZE, selectedTokenCharacter, selectedToken,
  sheetPanelOpen, isSelectedTokenTurn, combatTarget, pinViewerOpen, pinEditorOpen, viewingPin, editingPin,
  pendingPinPos, onPinCreated, onPinUpdated, toggleTorch, placingLight, lightEditorOpen, editingLight, pendingLightPos,
  wallSoundDialogOpen, wallSoundDialogWall, lightBatchOpen, radialMenu, onAddCondition, onRemoveCondition,
  onRadialDeleteToken, onRadialOpenSheet, onConfigureToken, wardrobeState, onOpenWardrobe, onWardrobeSkinSet,
} = injectGamePage();
</script>
