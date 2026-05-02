<template>
  <q-page class="game-page">
    <!-- Top App Bar -->
    <q-toolbar class="game-toolbar bg-dark text-white">
      <div class="row items-center q-gutter-sm">
        <q-btn flat round dense icon="arrow_back" color="accent" @click="router.push({ name: 'campaign' })" />
        <q-separator vertical spaced dark />
        <q-badge color="accent" outline class="text-uppercase">Noctaris</q-badge>
        <q-separator vertical spaced dark />
        <div class="text-subtitle2">{{ campaign.currentCampaign?.name }}</div>
        <q-separator vertical spaced dark />
        <q-btn-dropdown
          flat
          dense
          :color="statusColor"
          :label="campaignStatusLabel"
          size="sm"
          no-caps
          class="q-ml-xs"
          :disable="!isMJ"
        >
          <q-list dense>
            <q-item clickable v-close-popup @click="changeStatus('Preparation')" :active="campaignStatus === 'Preparation'">
              <q-item-section avatar><q-icon name="build" color="blue-grey" size="xs" /></q-item-section>
              <q-item-section>Préparation</q-item-section>
            </q-item>
            <q-item clickable v-close-popup @click="changeStatus('Active')" :active="campaignStatus === 'Active'">
              <q-item-section avatar><q-icon name="play_arrow" color="positive" size="xs" /></q-item-section>
              <q-item-section>En cours</q-item-section>
            </q-item>
            <q-item clickable v-close-popup @click="changeStatus('Paused')" :active="campaignStatus === 'Paused'">
              <q-item-section avatar><q-icon name="pause" color="warning" size="xs" /></q-item-section>
              <q-item-section>En pause</q-item-section>
            </q-item>
            <q-item clickable v-close-popup @click="changeStatus('Ended')" :active="campaignStatus === 'Ended'">
              <q-item-section avatar><q-icon name="stop" color="negative" size="xs" /></q-item-section>
              <q-item-section>Terminée</q-item-section>
            </q-item>
          </q-list>
        </q-btn-dropdown>
      </div>
      <q-space />
      <div class="row items-center q-gutter-xs">
        <q-btn
          v-if="isMJ"
          flat
          round
          dense
          icon="layers"
          :color="activePanel === 'scenes' ? 'accent' : 'grey-5'"
          @click="openPanel('scenes')"
        >
          <q-tooltip>Scénes</q-tooltip>
        </q-btn>
        <q-btn
          v-if="isMJ"
          flat
          round
          dense
          icon="groups"
          :color="activePanel === 'actors' ? 'accent' : 'grey-5'"
          @click="openPanel('actors')"
        >
          <q-tooltip>Acteurs</q-tooltip>
        </q-btn>
        <q-btn
          v-if="isMJ"
          flat
          round
          dense
          icon="push_pin"
          :color="activePanel === 'pins' ? 'accent' : 'grey-5'"
          @click="openPanel('pins')"
        >
          <q-tooltip>Épingles</q-tooltip>
        </q-btn>
        <q-btn
          flat
          round
          dense
          icon="menu_book"
          :color="activePanel === 'journal' ? 'accent' : 'grey-5'"
          @click="openPanel('journal')"
        >
          <q-tooltip>Journal</q-tooltip>
        </q-btn>
        <q-btn
          flat
          round
          dense
          icon="mdi-sword"
          :color="activePanel === 'combat' ? 'accent' : 'grey-5'"
          @click="openPanel('combat')"
        >
          <q-tooltip>Combat</q-tooltip>
        </q-btn>
        <q-btn
          v-if="isMJ"
          flat
          round
          dense
          icon="mdi-shield-sword"
          :color="activePanel === 'encounter' ? 'accent' : 'grey-5'"
          @click="openPanel('encounter')"
        >
          <q-tooltip>Rencontres</q-tooltip>
        </q-btn>
        <q-btn
          flat
          round
          dense
          icon="chat"
          :color="activePanel === 'chat' ? 'accent' : 'grey-5'"
          @click="openPanel('chat')"
        >
          <q-tooltip>Chat</q-tooltip>
        </q-btn>
        <q-btn
          v-if="isMJ"
          flat round dense icon="settings" color="accent"
          @click="openCampaignSettings"
        >
          <q-tooltip>Paramètres de la campagne</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="fullscreen" color="accent" />
      </div>
    </q-toolbar>

    <!-- Canvas / Map Area with pan & zoom -->
    <div class="canvas-container" ref="canvasContainerRef">
      <!-- Left Tool Dock -->
      <div class="tool-dock column">
        <q-btn round dense flat icon="pan_tool" color="accent" />
        <q-btn round dense flat icon="mdi-ruler" color="accent" />
        <q-btn round dense flat icon="brush" color="accent" />
        <q-btn round dense flat icon="place" color="accent" />
        <q-separator spaced dark />
        <q-fab
          padding="0.5rem"
          round
          dense
          flat
          icon="mdi-home-city"
          color="accent"
          direction="right"
        >
          <q-fab-action color="secondary" icon="mdi-wall">
            <q-tooltip>Mur (bloque la lumière)</q-tooltip>
          </q-fab-action>
          <q-fab-action color="secondary" icon="mdi-square-outline">
            <q-tooltip>Mur invisible</q-tooltip>
          </q-fab-action>
          <q-fab-action color="secondary" icon="mdi-door">
            <q-tooltip>Porte</q-tooltip>
          </q-fab-action>
          <q-fab-action color="secondary" icon="mdi-window-closed-variant">
            <q-tooltip>Fenêtre (laisse passer la lumère)</q-tooltip>
          </q-fab-action>
        </q-fab>

        <q-fab
          padding="0.5rem"
          round
          dense
          flat
          icon="mdi-post-lamp"
          color="accent"
          direction="down"
        >
          <q-fab-action color="secondary" icon="mdi-globe-light">
            <q-tooltip>Lumière</q-tooltip>
          </q-fab-action>
          <q-fab-action icon="dark_mode" color="secondary" @click="applyPreset('night')">
            <q-tooltip>Mode nuit</q-tooltip>
          </q-fab-action>

          <q-fab-action icon="light_mode" color="secondary" @click="applyPreset('sunrise')">
            <q-tooltip>Lever du soleil</q-tooltip>
          </q-fab-action>
          <q-fab-action icon="wb_sunny" color="secondary" @click="applyPreset('day')">
            <q-tooltip>Plein jour</q-tooltip>
          </q-fab-action>
          <q-fab-action icon="tonality" color="secondary" @click="applyPreset('sunset')">
            <q-tooltip>Couché du soleil</q-tooltip>
          </q-fab-action>
          <q-fab-action icon="delete" color="negative">
            <q-tooltip>Supprime toute les lumières</q-tooltip>
          </q-fab-action>
        </q-fab>

        <q-btn
          v-if="isMJ && campaignStatus === 'Preparation'"
          round dense flat
          icon="mdi-door-open"
          :color="addingPortal ? 'cyan-4' : 'accent'"
          @click="addingPortal = !addingPortal"
        >
          <q-tooltip>{{ addingPortal ? 'Annuler placement' : 'Placer un portail' }}</q-tooltip>
        </q-btn>
      </div>

      <!-- Spawn overlay (MJ en mode invocation) -->
      <div v-if="spawningTemplateId" class="spawn-overlay" @click="onSpawnClick">
        <q-icon name="mdi-shield-sword" size="48px" color="accent" class="q-mb-sm" />
        <div class="text-body2 text-cream">Cliquez sur la carte pour invoquer la rencontre</div>
        <q-btn flat dense label="Annuler" color="grey-5" class="q-mt-sm" @click.stop="spawningTemplateId = null" />
      </div>

      <!-- Pause overlay (joueurs uniquement) -->
      <div v-if="campaignStatus === 'Paused' && !isMJ" class="paused-overlay">
        <q-icon name="pause_circle" size="72px" color="grey-4" />
        <div class="text-h5 text-grey-4 q-mt-md">Session en pause</div>
      </div>

      <!-- Phase 4 — Pixi canvas (étapes 1-3: background + grille + ambiance + tokens) -->
      <PixiStage
        ref="pixiStageRef"
        :mapUrl="mapUrl"
        :mapWidth="MAP_WIDTH"
        :mapHeight="MAP_HEIGHT"
        :gridSize="GRID_SIZE"
        :panX="pan.x"
        :panY="pan.y"
        :scale="scale"
        :ambientColor="lightProps.ambientColor"
        :ambientBrightness="lightProps.ambientBrightness"
        :ambientSaturation="lightProps.ambientSaturation"
        :tokens="tokens"
        :visibleTokenIds="visibleTokenIds"
        :selectedTokenId="tokenStore.selected.tokenId"
        :isMJ="isMJ"
        :currentUserId="currentUserId"
        :apiBase="apiBase ?? ''"
        :viewerTokens="viewerTokens"
        :fogEnabled="fogConfig.enabled"
        :pins="visiblePins"
        :isPreparation="campaignStatus === 'Preparation'"
        :pinDragOverride="pinDrag.active ? { pinId: pinDrag.pinId, x: pinDrag.x, y: pinDrag.y } : null"
        :hoveredPinId="hoveredPinId"
      />

      <!-- Viewport (HTML layers: fog — tokens/lights/pins now in Pixi) -->
      <GameMapStage
        :stageStyle="mapStageStyle"
        :mapUrl="mapUrl"
        :mapWidth="MAP_WIDTH"
        :mapHeight="MAP_HEIGHT"
        :gridSize="GRID_SIZE"
        :hideBg="true"
        :globalLightEnabled="lightProps.globalLightEnabled"
        :globalLightIntensity="lightProps.globalLightIntensity"
        :globalLightColor="lightProps.globalLightColor"
        :globalLightAngle="lightProps.globalLightAngle"
        :ambientColor="lightProps.ambientColor"
        :ambientBrightness="lightProps.ambientBrightness"
        :ambientSaturation="lightProps.ambientSaturation"
        @wheel="onWheel"
        @pointerdown="onPointerDownWrapped"
        @pointermove="onPointerMoveWrapped"
        @pointerup="onPointerUpWrapped"
        @drop="onDrop"
        @click="onMapClick"
        @dblclick="onMapDblClick"
        @contextmenu.prevent="onMapContextMenu"
      >
        <!-- MapPinLayer migré dans PixiStage (PinLayer.ts — étape 5) -->
        <!-- <MapPinLayer ... /> -->
        <!-- TokenLightLayer migré dans PixiStage (LightLayer.ts — étape 4) -->
        <!-- <TokenLightLayer ... /> -->
        <FogOfWar
          ref="fogOfWarRef"
          v-if="fogConfig.enabled"
          :width="MAP_WIDTH"
          :height="MAP_HEIGHT"
          :gridSize="GRID_SIZE"
          :tokens="tokens"
          :visionShapes="visionShapes"
          :lightShapes="visibleLightShapes"
          :isMJ="isMJ"
          :currentUserId="currentUserId"
          :fogConfig="{
            mapStageId: fogConfig.id,
            fogEnabled: fogConfig.enabled,
            fogExplorationEnabled: fogConfig.explorationEnabled,
            fogUnexploredOpacity: fogConfig.unexploredOpacity,
            fogExploredOpacity: fogConfig.exploredOpacity,
            fogColorHex: fogConfig.colorHex,
            fogResolution: fogConfig.resolution,
          }"
        />
        <!-- Ping layer — au-dessus du fog -->
        <div
          v-for="ping in activePings"
          :key="ping.id"
          class="map-ping"
          :style="{ left: ping.x + 'px', top: ping.y + 'px', '--ping-color': ping.color }"
        >
          <span class="ping-label">{{ ping.senderName }}</span>
        </div>
      </GameMapStage>

      <!-- Spawn point marker (MJ only) -->
      <div
        v-if="isMJ && map.currentStage"
        class="spawn-point-marker"
        :class="{ dragging: draggingSpawn }"
        :style="{
          left: (pan.x + (tempSpawnX ?? map.currentStage.spawnPointX ?? 0) * scale) + 'px',
          top: (pan.y + (tempSpawnY ?? map.currentStage.spawnPointY ?? 0) * scale) + 'px',
        }"
        @pointerdown.stop="onSpawnPointerDown"
      >
        <q-icon name="mdi-map-marker-star" size="28px" color="yellow" />
        <q-tooltip>Point d'apparition joueurs (glisser pour déplacer)</q-tooltip>
      </div>

      <!-- Portals -->
      <template v-for="portal in (map.currentStage?.portals ?? [])" :key="portal.id">
        <div
          class="stage-portal"
          :class="{
            'stage-portal--editable': isMJ && campaignStatus === 'Preparation',
            'stage-portal--dragging': draggingPortalId === portal.id,
          }"
          :style="{
            left: (pan.x + (draggingPortalId === portal.id && draggingPortalPos ? draggingPortalPos.posX : portal.posX) * scale) + 'px',
            top: (pan.y + (draggingPortalId === portal.id && draggingPortalPos ? draggingPortalPos.posY : portal.posY) * scale) + 'px',
          }"
          @click.stop="onPortalClick(portal)"
          @pointerdown.stop="isMJ && campaignStatus === 'Preparation' ? onPortalPointerDown($event, portal) : undefined"
        >
          <q-icon :name="portal.icon || 'mdi-elevator'" size="20px" color="white" />
          <q-btn
            v-if="isMJ && campaignStatus === 'Preparation'"
            class="portal-delete-btn"
            flat round dense size="xs"
            icon="delete" color="negative"
            @click.stop="onDeletePortal(portal)"
          />
          <q-tooltip v-if="!isMJ">Emprunter ce portail</q-tooltip>
        </div>
      </template>

      <!-- Portal placement overlay (MJ) -->
      <div v-if="addingPortal && isMJ" class="spawn-overlay" @click="onPortalPlacementClick">
        <q-icon name="mdi-door-open" size="48px" color="cyan-4" class="q-mb-sm" />
        <div class="text-body2 text-cream">Cliquez sur la carte pour placer le portail</div>
        <q-btn flat dense label="Annuler" color="grey-5" class="q-mt-sm" @click.stop="addingPortal = false" />
      </div>

      <!-- Portal config dialog -->
      <q-dialog v-model="portalDialog" persistent>
        <q-card style="min-width: 360px">
          <q-card-section class="text-h6">Nouveau portail</q-card-section>
          <q-card-section class="q-pt-none q-gutter-sm">
            <q-input v-model="portalForm.label" label="Label *" dense outlined />
            <q-select
              v-model="portalForm.targetStageId"
              :options="portalTargetOptions"
              option-value="id"
              option-label="label"
              emit-value
              map-options
              label="Étage cible *"
              dense outlined
              @update:model-value="portalForm.returnPortalId = ''"
            />
            <q-select
              v-model="portalForm.returnPortalId"
              :options="portalReturnOptions"
              option-value="id"
              option-label="label"
              emit-value
              map-options
              clearable
              label="Portail retour (optionnel)"
              hint="Si défini, arrive à ce portail. Sinon, spawn point de l'étage."
              dense outlined
              :disable="!portalForm.targetStageId || portalReturnOptions.length === 0"
            />
            <q-select
              v-model="portalForm.icon"
              :options="portalIconOptions"
              option-value="value"
              option-label="label"
              emit-value
              map-options
              label="Icône"
              dense outlined
            >
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section avatar><q-icon :name="scope.opt.value" /></q-item-section>
                  <q-item-section>{{ scope.opt.label }}</q-item-section>
                </q-item>
              </template>
            </q-select>
          </q-card-section>
          <q-card-actions align="right">
            <q-btn flat label="Annuler" v-close-popup />
            <q-btn color="primary" label="Créer" @click="onConfirmCreatePortal" :disable="!portalForm.targetStageId || !portalForm.label" />
          </q-card-actions>
        </q-card>
      </q-dialog>

      <!-- Overlays -->
      <div class="overlay-top-center text-grey-3">
        <div class="row justify-center">
          <q-badge outline color="grey-7">Scéne: {{ mapData.name }}</q-badge>
        </div>
        <div v-if="isMJ" class="row justify-center q-mt-xs">
          <q-select
            dense
            outlined
            options-dense
            v-model="map.currentStageLevel"
            :options="stageOptions"
            emit-value
            map-options
            style="min-width: 220px"
          />
        </div>
      </div>
      <div class="overlay-bottom-right column items-center q-gutter-xs">
        <q-btn dense round outline icon="remove" color="accent" @click="zoomOut" />
        <q-badge color="grey-8">{{ Math.round(zoom * 100) }}%</q-badge>
        <q-btn dense round outline icon="add" color="accent" @click="zoomIn" />
      </div>
    </div>

    <!-- Unified right-side dialog (single open at a time) -->
    <q-dialog
      v-model="panelOpen"
      position="right"
      seamless
      transition-show="slide-left"
      transition-hide="slide-right"
    >
      <q-card :class="activePanel === 'chat' ? 'chat-panel' : 'side-panel'">
        <q-card-section class="row items-center justify-between" v-if="activePanel !== 'chat'">
          <div class="text-subtitle2">{{ panelTitle }}</div>
          <q-btn dense flat round icon="close" @click="closePanel" />
        </q-card-section>
        <q-card-section class="row items-center justify-between chat-header" v-else>
          <div class="row items-center q-gutter-sm">
            <q-icon name="chat" />
            <div class="text-subtitle2">Chat</div>
          </div>
          <div class="row items-center q-gutter-xs">
            <q-btn dense flat round icon="mdi-dice-d20" color="accent" @click="chatPanelRef?.quickRoll('1d20')">
              <q-tooltip>Lancer 1d20</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-dice-6" color="accent" @click="chatPanelRef?.quickRoll('1d6')">
              <q-tooltip>Lancer 1d6</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-eye-off" color="deep-purple-3" @click="chatPanelRef?.quickRoll('1d20', true)">
              <q-tooltip>Jet secret 1d20 (visible uniquement par vous)</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-dice-multiple" color="accent">
              <q-tooltip>Formule personnalisée</q-tooltip>
              <q-menu anchor="bottom right" self="top right" :offset="[0, 4]" @hide="resetCustomDice">
                <div class="custom-dice-popup q-pa-md column q-gutter-sm">
                  <div class="text-caption text-grey-4">Formule personnalisée</div>
                  <div class="row items-center q-gutter-xs">
                    <q-input
                      v-model.number="customDice.count"
                      type="number" dense outlined dark
                      label="Nb dés" style="width: 68px"
                      :min="1" :max="100"
                    />
                    <span class="text-grey-3 text-weight-bold">d</span>
                    <q-input
                      v-model.number="customDice.sides"
                      type="number" dense outlined dark
                      label="Faces" style="width: 68px"
                      :min="2" :max="1000"
                    />
                    <q-input
                      v-model.number="customDice.modifier"
                      type="number" dense outlined dark
                      label="±Mod" style="width: 68px"
                    />
                  </div>
                  <div class="text-caption text-grey-5">→ {{ customDiceFormula }}</div>
                  <q-toggle
                    v-model="customDice.secret"
                    dense
                    color="deep-purple-3"
                    label="Jet secret"
                    class="text-caption text-grey-4"
                  />
                  <q-btn
                    :label="customDice.secret ? 'Lancer (secret)' : 'Lancer'"
                    :color="customDice.secret ? 'deep-purple-3' : 'deep-purple-5'"
                    dense unelevated
                    :disable="!customDiceValid"
                    @click="rollCustomDice"
                    v-close-popup
                  />
                </div>
              </q-menu>
            </q-btn>
            <q-separator vertical spaced />
            <q-btn dense flat round icon="close" color="grey-5" @click="closePanel" />
          </div>
        </q-card-section>
        <q-separator />

        <!-- Panel Content via components -->
        <GameScenesPanel v-if="activePanel === 'scenes'" />
        <GameActorsPanel v-else-if="activePanel === 'actors'" />
        <GamePinsPanel
          v-else-if="activePanel === 'pins'"
          :stageId="map.currentStage?.id ?? ''"
          :isMJ="isMJ"
          @startPlacingPin="placingPin = true; closePanel()"
        />
        <GameJournalPanel v-else-if="activePanel === 'journal'" :isMJ="isMJ" />
        <GameCombatPanel v-else-if="activePanel === 'combat'" :isMJ="isMJ" :stageId="map.currentStage?.id ?? null" />
        <GameEncounterPanel
          v-else-if="activePanel === 'encounter'"
          :stageId="map.currentStage?.id ?? null"
          @startSpawning="onStartSpawning"
        />
        <GameChatPanel v-else-if="activePanel === 'chat'" ref="chatPanelRef" :isMJ="isMJ" />
      </q-card>
    </q-dialog>
    <!-- Token Radial Menu -->
    <TokenRadialMenu
      v-if="radialMenu.token"
      :token="radialMenu.token"
      :position="radialMenu.position"
      :isMJ="isMJ"
      :currentUserId="currentUserId"
      :definitions="conditionStore.definitions"
      @close="radialMenu.token = null"
      @addCondition="onAddCondition"
      @removeCondition="onRemoveCondition"
      @deleteToken="onRadialDeleteToken"
    />

    <!-- MapPin Viewer -->
    <MapPinViewer
      v-model="pinViewerOpen"
      :pin="viewingPin"
      :isMJ="isMJ"
      :currentUserId="currentUserId"
      :campaignCharacters="characterStore.getCharacters"
      :selectedCharacterId="selectedTokenCharacter?.id ?? null"
    />

    <!-- MapPin Editor (placement + édition depuis carte) -->
    <MapPinEditor
      v-if="map.currentStage?.id"
      v-model="pinEditorOpen"
      :stageId="map.currentStage.id"
      :pin="editingPin"
      v-bind="pendingPinPos ? { initialPos: pendingPinPos } : {}"
      @created="onPinCreated"
      @updated="onPinUpdated"
    />
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { GameStore } from 'src/stores/game';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { useGridSnap } from 'src/composables/useGridSnap';
import { useKeyRepeat } from 'src/composables/useKeyRepeat';
import { usePanZoom } from 'src/composables/usePanZoom';
import { useVision } from 'src/composables/useVision';
import GameMapStage from 'src/components/game/GameMapStage.vue';

import { realtime } from 'src/boot/realtime';
import { useRealtimeTokens } from 'src/composables/useRealtimeTokens';
import { useRealtimeCampaign } from 'src/composables/useRealtimeCampaign';
import { useRealtimeStageUpdates } from 'src/composables/useRealtimeMapStages';
import { useRealtimeCombat } from 'src/composables/useRealtimeCombat';
import { useRealtimeJournal } from 'src/composables/useRealtimeJournal';

import GameScenesPanel from 'src/components/game/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/GameEncounterPanel.vue';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';
// import TokenLightLayer from 'src/components/game/TokenLightLayer.vue'; // migré dans PixiStage (LightLayer.ts — étape 4)
import TokenRadialMenu from 'src/components/game/TokenRadialMenu.vue';
// import MapPinLayer from 'src/components/game/MapPinLayer.vue'; // migré dans PixiStage (PinLayer.ts — étape 5)
import MapPinEditor from 'src/components/game/MapPinEditor.vue';
import MapPinViewer from 'src/components/game/MapPinViewer.vue';
import FogOfWar from 'src/components/game/FogOfWar.vue';
import PixiStage from 'src/components/game/PixiStage.vue';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import { MapPinStore } from 'src/stores/mapPin';
import { JournalStore } from 'src/stores/journal';
import { CombatStore } from 'src/stores/combat';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { ConditionStore } from 'src/stores/condition';
import { InventoryStore } from 'src/stores/inventory';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { StagePortalDto } from 'src/interfaces/api/map/stagePortalDto';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'packs' | 'inspector' | 'chat' | null;

// Pixi stage ref
const pixiStageRef = ref<InstanceType<typeof PixiStage> | null>(null);

// Active panel (single) and dialog model
const fogOfWarRef = ref<InstanceType<typeof FogOfWar> | null>(null);
const chatPanelRef = ref<InstanceType<typeof GameChatPanel> | null>(null);
const activePanel = ref<Panel>(null);

// Custom dice popup state
const customDice = ref({ count: 2, sides: 6, modifier: 0, secret: false });
const customDiceFormula = computed(() => {
  const { count, sides, modifier } = customDice.value;
  const mod = modifier > 0 ? `+${modifier}` : modifier < 0 ? `${modifier}` : '';
  return `${count}d${sides}${mod}`;
});
const customDiceValid = computed(() => customDice.value.count >= 1 && customDice.value.sides >= 2);
function resetCustomDice() { customDice.value = { count: 2, sides: 6, modifier: 0, secret: false }; }
function rollCustomDice() { chatPanelRef.value?.quickRoll(customDiceFormula.value, customDice.value.secret); }
const panelOpen = computed({
  get: () => activePanel.value !== null,
  set: (v: boolean) => {
    if (!v) activePanel.value = null;
  },
});
function openPanel(p: Exclude<Panel, null>) {
  activePanel.value = activePanel.value === p ? null : p;
}
function closePanel() {
  activePanel.value = null;
}
const panelTitle = computed(() => {
  switch (activePanel.value) {
    case 'scenes':
      return 'Scénes';
    case 'actors':
      return 'Acteurs';
    case 'pins':
      return 'Épingles';
    case 'journal':
      return 'Journal';
    case 'combat':
      return 'Combat';
    case 'encounter':
      return 'Rencontres';
    default:
      return '';
  }
});

// Stores
const game = GameStore();
const campaign = CampaignStore();
const map = MapStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
const explorationHistoryStore = ExplorationHistoryStore();
const pinStore = MapPinStore();
const journalStore = JournalStore();
const combatStore = CombatStore();
const encounterStore = EncounterStore();
const conditionStore = ConditionStore();
const inventoryStore = InventoryStore();

// Character sheet (defined after tokenStore is available; tokens computed is declared later but tokenStore is accessible)
function openCharacterSheet(tokenId: string) {
  const stageTokens = tokenStore.getTokensByStage(map.currentStage?.id);
  const token = stageTokens.find((t) => t.id === tokenId);
  if (!token?.character) return;
  const character = token.character;
  if (!isMJ.value && character.owner?.id !== currentUserId.value) return;
  dialog.showDialogComponent(CharacterSheetDialog, () => {}, {
    character,
    isMJ: isMJ.value,
    currentUserId: currentUserId.value,
    campaignCharacters: characterStore.getCharacters,
  });
}

// Radial menu state
const radialMenu = ref<{ token: TokenDto | null; position: { x: number; y: number } }>({
  token: null,
  position: { x: 0, y: 0 },
});
async function onAddCondition(tokenId: string, defId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await tokenStore.addConditionToToken(stageId, tokenId, defId);
  // Update radial menu token reference
  const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
  if (updated) radialMenu.value.token = updated;
}
async function onRemoveCondition(tokenId: string, conditionId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await tokenStore.removeConditionFromToken(stageId, tokenId, conditionId);
  const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
  if (updated) radialMenu.value.token = updated;
}
async function onRadialDeleteToken(tokenId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  radialMenu.value.token = null;
  await tokenStore.deleteToken(stageId, tokenId);
}

// Ping state
interface ActivePing { id: string; x: number; y: number; senderName: string; color: string; }
const activePings = ref<ActivePing[]>([]);
const PING_COLORS = ['#f59e0b', '#10b981', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c'];
function pingColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
  return PING_COLORS[h % PING_COLORS.length] ?? PING_COLORS[0]!;
}
function spawnPing(x: number, y: number, senderName: string) {
  const id = crypto.randomUUID();
  activePings.value.push({ id, x, y, senderName, color: pingColor(senderName) });
  setTimeout(() => { activePings.value = activePings.value.filter((p) => p.id !== id); }, 2500);
}

// Pan wrappers — long press 1s déclenche un ping
// _ping.el = .map-stage (div transformé). Pour coords monde, utilise parentElement (.map-viewport non-transformé).
const _ping = reactive({ startX: 0, startY: 0, curX: 0, curY: 0, viewport: null as HTMLElement | null, timer: null as ReturnType<typeof setTimeout> | null });
function _firePing() {
  const viewport = _ping.viewport;
  if (!viewport) return;
  const rect = viewport.getBoundingClientRect();
  const worldX = (_ping.curX - rect.left - pan.x) / scale.value;
  const worldY = (_ping.curY - rect.top - pan.y) / scale.value;
  const stageId = map.currentStage?.id;
  const senderName = session.getUser()?.pseudo ?? session.getUser()?.email ?? 'Anonyme';
  if (stageId && senderName) {
    spawnPing(worldX, worldY, senderName);
    void realtime.sendPing(stageId, worldX, worldY, senderName);
  }
}
function _cancelPing() {
  if (_ping.timer !== null) { clearTimeout(_ping.timer); _ping.timer = null; }
}
function onPointerDownWrapped(e: MouseEvent) {
  const { x: worldX, y: worldY } = screenToWorld(e.clientX, e.clientY);

  if (isMJ.value) {
    const pinHit = hitTestPin(worldX, worldY);
    if (pinHit) {
      startPinDrag(pinHit, e, worldX, worldY);
      return;
    }
  }

  const hit = hitTestToken(worldX, worldY);
  if (hit && isOwnerOf(hit)) {
    startTokenDrag(hit, e, worldX, worldY);
    return;
  }

  _ping.startX = _ping.curX = e.clientX;
  _ping.startY = _ping.curY = e.clientY;
  _ping.viewport = (e.currentTarget as HTMLElement | null)?.parentElement ?? null;
  _ping.timer = setTimeout(() => { _ping.timer = null; _firePing(); }, 1000);
  onPointerDown(e);
}
function onPointerMoveWrapped(e: MouseEvent) {
  _ping.curX = e.clientX;
  _ping.curY = e.clientY;
  if (_ping.timer !== null && Math.hypot(e.clientX - _ping.startX, e.clientY - _ping.startY) > 20) _cancelPing();
  const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);
  const ph = hitTestPin(wx, wy);
  hoveredPinId.value = ph ? ph.id : null;
  onPointerMove(e);
}
function onPointerUpWrapped(e: MouseEvent) {
  _cancelPing();
  onPointerUp(e);
}

// Spawn mode state
const spawningTemplateId = ref<string | null>(null);

function onStartSpawning(templateId: string) {
  spawningTemplateId.value = templateId;
  closePanel();
}

// Spawn point drag (MJ)
const draggingSpawn = ref(false);
const tempSpawnX = ref<number | null>(null);
const tempSpawnY = ref<number | null>(null);

function onSpawnPointerDown(e: PointerEvent) {
  e.stopPropagation();
  const container = (e.currentTarget as HTMLElement).closest('.canvas-container');
  if (!container) return;
  draggingSpawn.value = true;
  tempSpawnX.value = map.currentStage?.spawnPointX ?? 0;
  tempSpawnY.value = map.currentStage?.spawnPointY ?? 0;

  const onMove = (me: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    tempSpawnX.value = (me.clientX - rect.left - pan.x) / scale.value;
    tempSpawnY.value = (me.clientY - rect.top - pan.y) / scale.value;
  };
  const onUp =  () => {
    window.removeEventListener('pointermove', onMove);
    draggingSpawn.value = false;
    const stage = map.currentStage;
    if (!stage || tempSpawnX.value === null || tempSpawnY.value === null) { tempSpawnX.value = tempSpawnY.value = null; return; }
    const campaignId = campaign.currentCampaignId;
    if (campaignId) void map.saveStageConfig({ ...stage, spawnPointX: tempSpawnX.value, spawnPointY: tempSpawnY.value }, campaignId);
    tempSpawnX.value = tempSpawnY.value = null;
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
}

async function onSpawnClick(e: MouseEvent) {
  if (!spawningTemplateId.value) return;
  const el = e.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left - pan.x) / scale.value;
  const y = (e.clientY - rect.top - pan.y) / scale.value;
  const stageId = map.currentStage?.id;
  const campaignId = campaign.currentCampaignId;
  if (!stageId || !campaignId) return;
  const templateId = spawningTemplateId.value;
  spawningTemplateId.value = null;
  const spawnedTokens = await encounterStore.spawn(campaignId, templateId, { stageId, originX: x, originY: y });
  for (const token of spawnedTokens) {
    const existing = tokenStore.tokensByStage[stageId] ?? [];
    if (!existing.find((t) => t.id === token.id)) tokenStore.addToken(stageId, token);
  }
}

// Portal management (MJ)
const addingPortal = ref(false);
const portalDialog = ref(false);
const draggingPortalId = ref<string | null>(null);
const draggingPortalPos = ref<{ posX: number; posY: number } | null>(null);
const portalForm = ref({ posX: 0, posY: 0, targetStageId: '', label: '', icon: 'mdi-elevator', targetX: 0, targetY: 0, returnPortalId: '' });

const portalTargetOptions = computed(() => {
  const currentStageId = map.currentStage?.id;
  return map.maps.flatMap((m) =>
    (m.stages ?? [])
      .filter((s) => s.id !== currentStageId)
      .map((s) => ({ id: s.id, label: `${m.name} — ${s.name}` })),
  );
});

const portalReturnOptions = computed(() => {
  const targetStage = map.maps.flatMap((m) => m.stages ?? []).find((s) => s.id === portalForm.value.targetStageId);
  return (targetStage?.portals ?? []).map((p) => ({ id: p.id, label: p.label || p.id }));
});

const portalIconOptions = [
  { value: 'mdi-elevator', label: 'Ascenseur' },
  { value: 'mdi-stairs-up', label: 'Escalier montant' },
  { value: 'mdi-stairs-down', label: 'Escalier descendant' },
  { value: 'mdi-gate', label: 'Portail' },
  { value: 'mdi-arrow-right-circle', label: 'Passage' },
];

function onPortalPlacementClick(e: MouseEvent) {
  if (!addingPortal.value || !isMJ.value) return;
  const el = e.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left - pan.x) / scale.value;
  const y = (e.clientY - rect.top - pan.y) / scale.value;
  portalForm.value = { posX: x, posY: y, targetStageId: '', label: '', icon: 'mdi-elevator', targetX: 0, targetY: 0, returnPortalId: '' };
  addingPortal.value = false;
  portalDialog.value = true;
}

async function onConfirmCreatePortal() {
  const stageId = map.currentStage?.id;
  if (!stageId || !portalForm.value.targetStageId || !portalForm.value.label) return;
  const targetStage = map.maps.flatMap((m) => m.stages ?? []).find((s) => s.id === portalForm.value.targetStageId);
  const returnPortal = portalForm.value.returnPortalId
    ? (targetStage?.portals ?? []).find((p) => p.id === portalForm.value.returnPortalId)
    : undefined;
  portalForm.value.targetX = returnPortal?.posX ?? targetStage?.spawnPointX ?? 0;
  portalForm.value.targetY = returnPortal?.posY ?? targetStage?.spawnPointY ?? 0;
  try {
    await api.post(`map/stage/${stageId}/portals`, portalForm.value);
    if (campaign.currentCampaignId) await map.fetchAll(campaign.currentCampaignId);
  } catch {
    notify.errorNotify('Erreur lors de la création du portail.');
  }
  portalDialog.value = false;
}

async function onDeletePortal(portal: StagePortalDto) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  try {
    await api.delete(`map/stage/${stageId}/portals/${portal.id}`);
    if (campaign.currentCampaignId) await map.fetchAll(campaign.currentCampaignId);
  } catch {
    notify.errorNotify('Erreur lors de la suppression du portail.');
  }
}

function onPortalPointerDown(e: PointerEvent, portal: StagePortalDto) {
  if (!isMJ.value) return;
  e.stopPropagation();
  const container = (e.currentTarget as HTMLElement).closest('.canvas-container');
  if (!container) return;
  draggingPortalId.value = portal.id;
  draggingPortalPos.value = { posX: portal.posX, posY: portal.posY };

  const onMove = (me: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    draggingPortalPos.value = {
      posX: (me.clientX - rect.left - pan.x) / scale.value,
      posY: (me.clientY - rect.top - pan.y) / scale.value,
    };
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    const stageId = map.currentStage?.id;
    const pos = draggingPortalPos.value;
    draggingPortalId.value = null;
    draggingPortalPos.value = null;
    if (stageId && pos) {
      api.put(`map/stage/${stageId}/portals/${portal.id}`, { ...portal, ...pos })
        .then(() => { if (campaign.currentCampaignId) void map.fetchAll(campaign.currentCampaignId); })
        .catch(() => notify.errorNotify('Erreur lors du déplacement du portail.'));
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
}

function onPortalClick(portal: StagePortalDto) {
  if (campaignStatus.value === 'Preparation') return;
  const tokenId = tokenStore.selected.tokenId;
  if (!tokenId) {
    notify.infoNotify('Sélectionnez un token pour emprunter ce portail.');
    return;
  }
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  void api
    .post(`map/stage/${stageId}/portals/${portal.id}/traverse`, { tokenId })
    .catch(() => notify.errorNotify('Erreur lors de la traversée du portail.'));
}

// MapPin state
const pins = computed(() => pinStore.getPinsByStage(map.currentStage?.id));
const placingPin = ref(false);
const pinViewerOpen = ref(false);
const pinEditorOpen = ref(false);
const viewingPin = ref<MapPinDto | null>(null);
const editingPin = ref<MapPinDto | null>(null);
const pendingPinPos = ref<{ x: number; y: number } | null>(null);

function isPinInPlayerVision(pin: MapPinDto): boolean {
  const playerShapes = visionShapes.value.filter(
    (s) => s.token.character?.owner?.id === currentUserId.value,
  );
  return playerShapes.some((shape) => {
    const dist = Math.hypot(pin.posX - shape.cx, pin.posY - shape.cy);
    return dist <= shape.radius;
  });
}

function onPinClick(pin: MapPinDto) {
  if (!isMJ.value && !isPinInPlayerVision(pin)) return;
  viewingPin.value = pin;
  pinViewerOpen.value = true;
}
function onPinEdit(pin: MapPinDto) {
  editingPin.value = pin;
  pendingPinPos.value = null;
  pinEditorOpen.value = true;
}
function onPinCreated(pin: MapPinDto) {
  pendingPinPos.value = null;
  viewingPin.value = pin;
}
function onPinUpdated() {
  editingPin.value = null;
}
// Pins Pixi — visibility filter (mirrors MapPinLayer logic)
const visiblePins = computed(() => {
  const notPickedUp = pins.value.filter((p) => !p.isPickedUp);
  return isMJ.value
    ? notPickedUp
    : notPickedUp.filter((p) => p.isVisibleToPlayers || p.isClickable);
});

const pinDrag = reactive({ active: false, pinId: '', x: 0, y: 0 });
const hoveredPinId = ref<string | null>(null);

const PIN_HIT_RADIUS = 22;
function hitTestPin(worldX: number, worldY: number): MapPinDto | null {
  for (const pin of visiblePins.value) {
    const r = pin.isClickable
      ? Math.max(PIN_HIT_RADIUS, pin.triggerRadius * GRID_SIZE.value)
      : PIN_HIT_RADIUS;
    if (Math.hypot(worldX - pin.posX, worldY - pin.posY) <= r) return pin;
  }
  return null;
}

const PIN_DRAG_THRESHOLD = 5;
function startPinDrag(pin: MapPinDto, e: MouseEvent, worldX: number, worldY: number) {
  const dx = worldX - pin.posX;
  const dy = worldY - pin.posY;
  const startClientX = e.clientX;
  const startClientY = e.clientY;
  let didDrag = false;
  const onMove = (me: MouseEvent) => {
    if (!didDrag && Math.hypot(me.clientX - startClientX, me.clientY - startClientY) < PIN_DRAG_THRESHOLD) return;
    didDrag = true;
    const wp = screenToWorld(me.clientX, me.clientY);
    pinDrag.active = true;
    pinDrag.pinId = pin.id;
    pinDrag.x = wp.x - dx;
    pinDrag.y = wp.y - dy;
  };
  const onUp = () => {
    if (didDrag && map.currentStage?.id) {
      void pinStore.movePinPosition(pin.id, map.currentStage.id, pinDrag.x, pinDrag.y);
    }
    pinDrag.active = false;
    pinDrag.pinId = '';
    suppressNextClick = didDrag;
    window.removeEventListener('mousemove', onMove);
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp, { once: true });
}

function checkPinProximity(tokenId: string, tokenX: number, tokenY: number) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const visiblePins = pinStore.getPinsByStage(stageId).filter(
    (p) => p.triggerOnApproach,
  );
  for (const pin of visiblePins) {
    if (!pinStore.shouldTrigger(pin)) continue;
    const radiusPx = pin.triggerRadius * GRID_SIZE.value;
    const dist = Math.hypot(tokenX - pin.posX, tokenY - pin.posY);
    if (dist <= radiusPx) {
      void pinStore.logTrigger(pin.id);
      viewingPin.value = pin;
      pinViewerOpen.value = true;
    }
  }
}

// Bind realtime tokens to current stage at setup time
useRealtimeTokens(() => map.currentStage?.id ?? null, tokenStore);
useRealtimeCampaign(() => campaign.currentCampaignId);
useRealtimeStageUpdates(() => map.currentStage?.id ?? null, map);
useRealtimeCombat(() => campaign.currentCampaignId);
useRealtimeJournal(() => campaign.currentCampaignId);
const route = useRoute();
const router = useRouter();
function isTypingTarget(el: EventTarget | null): boolean {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName?.toLowerCase() ?? '';
  if (['input', 'textarea', 'select'].includes(tag)) return true;
  if (node.isContentEditable) return true;
  return false;
}

function onKeyDown(e: KeyboardEvent) {
  if (isTypingTarget(e.target)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === 'Escape') {
    if (tokenStore.selected.tokenId) tokenStore.deselect();
    return;
  }

  if (e.key === 'Delete') {
    const id = tokenStore.selected.tokenId;
    if (!id) return;
    const t = tokens.value.find((tk) => tk.id === id);
    if (t && !isOwnerOf(t)) return;
    e.preventDefault();
    keyRepeat.clear();
    if (id) void handleDelete(id);
    return;
  }

  const dirs: Record<string, [number, number]> = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  };
  const dir = dirs[e.key];
  if (!dir) return;
  e.preventDefault();
  keyRepeat.trigger(() => moveSelectedTokenBy(dir[0], dir[1]));
}

function onKeyUp() {
  keyRepeat.clear();
  if (keyboardMoveTimeout) {
    clearTimeout(keyboardMoveTimeout);
    keyboardMoveTimeout = null;
    const id = tokenStore.selected.tokenId;
    const t = tokens.value.find((tk) => tk.id === id);
    if (t) void handleMoveFinal({ tokenId: t.id, x: t.positionX, y: t.positionY });
  }
}

onMounted(async () => {
  const id = (route.params.id as string) || 'campaign-1';
  await game.init(id);
  if (campaign.currentCampaignId) {
    await campaign.fetchMyRole(campaign.currentCampaignId);
    await combatStore.fetchActive(campaign.currentCampaignId);
    await encounterStore.fetchByCampaign(campaign.currentCampaignId);
  }
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
  try {
    await realtime.start();
  } catch (e) {
    console.warn('[Realtime] start failed', e);
  }
  const stageId = map.currentStage?.id;
  if (stageId) {
    await tokenStore.fetchAllByStage(stageId);
    await pinStore.fetchByStage(stageId);
  }

  const clientId = localStorage.getItem('noctaris-client-id') ?? '';
  realtime.setHandlers({
    onMapPinCreated: (stageId, pin, originClientId) => {
      if (originClientId === clientId) return;
      pinStore.addPin(stageId, pin);
    },
    onMapPinUpdated: (stageId, pin, originClientId) => {
      if (originClientId === clientId) return;
      pinStore.updatePin(stageId, pin);
    },
    onMapPinDeleted: (stageId, pinId, originClientId) => {
      if (originClientId === clientId) return;
      pinStore.removePin(stageId, pinId);
    },
    onMapPinVisibilityChanged: (stageId, pinId, isVisible, originClientId) => {
      if (originClientId === clientId) return;
      pinStore.updatePinVisibility(stageId, pinId, isVisible);
    },
    onJournalEntryCreated: (_campaignId, entry, originClientId) => {
      if (originClientId === clientId) return;
      journalStore.addEntry(entry);
    },
    onJournalEntryUpdated: (_campaignId, entry, originClientId) => {
      if (originClientId === clientId) return;
      journalStore.replaceEntry(entry);
    },
    onJournalEntryDeleted: (_campaignId, entryId, originClientId) => {
      if (originClientId === clientId) return;
      journalStore.removeEntry(entryId);
    },
    onConditionAdded: (stageId, tokenId, condition, originClientId) => {
      if (originClientId === clientId) return;
      tokenStore.addTokenCondition(stageId, tokenId, condition);
    },
    onConditionRemoved: (stageId, tokenId, conditionId, originClientId) => {
      if (originClientId === clientId) return;
      tokenStore.removeTokenCondition(stageId, tokenId, conditionId);
    },
    onPingReceived: (stageId, x, y, senderName) => {
      const currentStageId = map.currentStage?.id;
      if (currentStageId !== stageId) return;
      spawnPing(x, y, senderName);
    },
    onStageActivated: (_campaignId, stage) => {
      const targetMap = map.maps.find((m) => m.stages?.some((s) => s.id === stage.id));
      if (!targetMap) return;
      if (map.currentMapId !== targetMap.id) map.setCurrentMap(targetMap.id);
      map.currentStageLevel = stage.level ?? 0;
      map.activatedStageId = stage.id;
    },
    onTokenMovedToStage: (_campaignId, sourceStageId, targetStageId, token) => {
      tokenStore.moveTokenToStage(sourceStageId, targetStageId, token);
      if (token.id === tokenStore.selected.tokenId) {
        const targetMap = map.maps.find((m) => m.stages?.some((s) => s.id === targetStageId));
        const targetStage = targetMap?.stages?.find((s) => s.id === targetStageId);
        if (targetMap && targetStage) {
          if (map.currentMapId !== targetMap.id) map.setCurrentMap(targetMap.id);
          map.currentStageLevel = targetStage.level ?? 0;
        }
      }
    },
    onInventoryItemAdded: (_campaignId, characterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemAdded(characterId, item);
    },
    onInventoryItemUpdated: (_campaignId, characterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemUpdated(characterId, item);
    },
    onInventoryItemRemoved: (_campaignId, characterId, itemId, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemRemoved(characterId, itemId);
    },
    onInventoryItemGiven: (_campaignId, fromCharacterId, toCharacterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemGiven(fromCharacterId, toCharacterId, item);
    },
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  keyRepeat.clear();
  combatStore.reset();
  encounterStore.reset();
});

// Header + stage selector
const mapData = computed(() => ({
  name: map.currentMap?.name ?? 'Scéne',
  gridSize: map.gridSize,
}));
const stageOptions = computed(() =>
  map.sortedStages.map((s) => ({ label: `${s.name} (niv. ${s.level})`, value: s.level })),
);

// Dimensions + image derived from store
const MAP_WIDTH = computed(() => map.mapWidth);
const MAP_HEIGHT = computed(() => map.mapHeight);
const GRID_SIZE = computed(() => map.gridSize);
const mapUrl = computed(() => map.mapUrl);

// Pan & zoom
const canvasContainerRef = ref<HTMLElement | null>(null);
const {
  zoom,
  scale,
  pan,
  stageStyle,
  onWheel,

  onPointerDown,
  onPointerMove,
  onPointerUp,
  zoomIn,
  zoomOut,
  fitView,
  centerOn,
} = usePanZoom(
  () => MAP_WIDTH.value,
  () => MAP_HEIGHT.value,
);

const mapStageStyle = computed(() => ({
  ...stageStyle.value,
  cursor: placingPin.value && isMJ.value ? 'crosshair' : '',
}));

// Grid snap (top-level — used by drag and drop)
const { snapToGrid, clampToStage } = useGridSnap(
  () => GRID_SIZE.value,
  () => MAP_WIDTH.value,
  () => MAP_HEIGHT.value,
);

// Helper: screen → world coordinates
function screenToWorld(clientX: number, clientY: number) {
  const rect = canvasContainerRef.value?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return {
    x: (clientX - rect.left - pan.x) / scale.value,
    y: (clientY - rect.top - pan.y) / scale.value,
  };
}

// Helper: owner check
function isOwnerOf(t: TokenDto): boolean {
  return isMJ.value || t.character?.owner?.id === currentUserId.value;
}

// Hit test token at world coordinates (visible tokens only)
function hitTestToken(worldX: number, worldY: number): TokenDto | null {
  const stageId = map.currentStage?.id;
  if (!stageId) return null;
  // Iterate in reverse so top-rendered token wins
  const list = [...tokens.value].reverse();
  for (const t of list) {
    if (!visibleTokenIds.value.has(t.id)) continue;
    const wCells = t.character.tokenWidthCells ?? 1;
    const hCells = t.character.tokenHeightCells ?? 1;
    const w = wCells * GRID_SIZE.value;
    const h = hCells * GRID_SIZE.value;
    if (worldX >= t.positionX && worldX < t.positionX + w &&
        worldY >= t.positionY && worldY < t.positionY + h) {
      return t;
    }
  }
  return null;
}

// Token drag state
const tokenDrag = reactive({ active: false, tokenId: '', dx: 0, dy: 0 });
let suppressNextClick = false;

function startTokenDrag(t: TokenDto, e: MouseEvent, worldX: number, worldY: number) {
  tokenDrag.active = true;
  tokenDrag.tokenId = t.id;
  tokenDrag.dx = worldX - t.positionX;
  tokenDrag.dy = worldY - t.positionY;
  let didDrag = false;

  const startSnap = snapToGrid(t.positionX, t.positionY);
  pixiStageRef.value?.showTokenHover(startSnap.x, startSnap.y, t.character.tokenWidthCells ?? 1, t.character.tokenHeightCells ?? 1, GRID_SIZE.value);

  const onMove = (me: MouseEvent) => {
    if (!tokenDrag.active) return;
    didDrag = true;
    const wp = screenToWorld(me.clientX, me.clientY);
    const { x, y } = snapToGrid(wp.x - tokenDrag.dx, wp.y - tokenDrag.dy);
    const wCells = tokens.value.find((tk) => tk.id === tokenDrag.tokenId)?.character.tokenWidthCells ?? 1;
    const hCells = tokens.value.find((tk) => tk.id === tokenDrag.tokenId)?.character.tokenHeightCells ?? 1;
    const clamped = clampToStage(x, y, wCells, hCells);
    handleMove({ tokenId: tokenDrag.tokenId, x: clamped.x, y: clamped.y });
    pixiStageRef.value?.showTokenHover(clamped.x, clamped.y, wCells, hCells, GRID_SIZE.value);
  };
  const onUp = () => {
    if (!tokenDrag.active) return;
    const t2 = tokens.value.find((tk) => tk.id === tokenDrag.tokenId);
    if (t2) void handleMoveFinal({ tokenId: tokenDrag.tokenId, x: t2.positionX, y: t2.positionY });
    tokenDrag.active = false;
    tokenDrag.tokenId = '';
    suppressNextClick = didDrag;
    pixiStageRef.value?.hideTokenHover();
    window.removeEventListener('mousemove', onMove);
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp, { once: true });
}

function onMapClick(e: MouseEvent) {
  if (suppressNextClick) { suppressNextClick = false; return; }
  const { x, y } = screenToWorld(e.clientX, e.clientY);

  // Pin placement mode
  if (placingPin.value && isMJ.value) {
    const pinHit = hitTestPin(x, y);
    if (!pinHit) {
      placingPin.value = false;
      editingPin.value = null;
      pendingPinPos.value = { x, y };
      pinEditorOpen.value = true;
      return;
    }
  }

  // Pin click
  const pinHit = hitTestPin(x, y);
  if (pinHit) {
    onPinClick(pinHit);
    return;
  }

  const hit = hitTestToken(x, y);
  if (hit && isOwnerOf(hit)) {
    handleSelect(hit.id);
  } else if (!hit) {
    tokenStore.deselect();
  }
}

function onMapDblClick(e: MouseEvent) {
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const hit = hitTestToken(x, y);
  if (hit) openCharacterSheet(hit.id);
}

function onMapContextMenu(e: MouseEvent) {
  const { x, y } = screenToWorld(e.clientX, e.clientY);

  const pinHit = hitTestPin(x, y);
  if (pinHit && isMJ.value) {
    onPinEdit(pinHit);
    return;
  }

  const hit = hitTestToken(x, y);
  if (hit && isOwnerOf(hit)) {
    radialMenu.value = { token: hit, position: { x: e.clientX, y: e.clientY } };
  }
}

// Keyboard — token movement and delete
const keyRepeat = useKeyRepeat();
let keyboardMoveTimeout: ReturnType<typeof setTimeout> | null = null;

function moveSelectedTokenBy(dxCells: number, dyCells: number) {
  const id = tokenStore.selected.tokenId;
  if (!id) return;
  const t = tokens.value.find((tk) => tk.id === id);
  if (!t || !isOwnerOf(t)) return;
  const wCells = t.character.tokenWidthCells ?? 1;
  const hCells = t.character.tokenHeightCells ?? 1;
  const snapped = snapToGrid(t.positionX, t.positionY);
  const target = clampToStage(
    snapped.x + dxCells * GRID_SIZE.value,
    snapped.y + dyCells * GRID_SIZE.value,
    wCells,
    hCells,
  );
  handleMove({ tokenId: t.id, x: target.x, y: target.y });
  if (keyboardMoveTimeout) clearTimeout(keyboardMoveTimeout);
  keyboardMoveTimeout = setTimeout(() => {
    const t2 = tokens.value.find((tk) => tk.id === id);
    if (t2) void handleMoveFinal({ tokenId: id, x: t2.positionX, y: t2.positionY });
  }, 500);
}
// Reset view when switching stage
watch(
  () => map.currentStageLevel,
  async () => {
    const stageId = map.currentStage?.id;
    if (stageId) {
      await tokenStore.fetchAllByStage(stageId);
      await pinStore.fetchByStage(stageId);
    }
    const vw = canvasContainerRef.value?.clientWidth ?? window.innerWidth;
    const vh = canvasContainerRef.value?.clientHeight ?? window.innerHeight;
    fitView(vw, vh);
    const myToken = (tokenStore.tokensByStage[stageId ?? ''] ?? []).find(
      (t) => t.character?.owner?.id === currentUserId.value,
    );
    if (myToken) {
      centerOn(myToken.positionX, myToken.positionY, vw, vh);
    }
  },
);
const apiBase = api.defaults.baseURL;

// Campaign status
const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
const currentUserId = computed(() => session.getUser()?.id ?? null);
const campaignStatus = computed(() => campaign.currentCampaign?.status ?? 'Preparation');
const statusColor = computed(() => {
  switch (campaignStatus.value) {
    case 'Active': return 'positive';
    case 'Paused': return 'warning';
    case 'Ended': return 'grey';
    default: return 'blue-grey';
  }
});
const campaignStatusLabel = computed(() => {
  switch (campaignStatus.value) {
    case 'Preparation': return 'Préparation';
    case 'Active': return 'En cours';
    case 'Paused': return 'En pause';
    case 'Ended': return 'Terminée';
    default: return campaignStatus.value;
  }
});
async function changeStatus(status: string) {
  if (!campaign.currentCampaignId) return;
  await campaign.updateStatus(campaign.currentCampaignId, status);
}

// Tokens for current stage
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));

const selectedTokenCharacter = computed(() => {
  const id = tokenStore.selected.tokenId;
  if (!id) return null;
  return tokens.value.find((t) => t.id === id)?.character ?? null;
});

const { visionShapes, visibleLightShapes, visibleTokenIds, viewerTokens } = useVision(
  () => tokens.value,
  () => isMJ.value,
  () => currentUserId.value,
  () => tokenStore.selected.tokenId,
  () => GRID_SIZE.value,
);

// Light and fog config from current stage
const lightProps = computed(() => {
  const s = map.currentStage;
  return {
    globalLightEnabled: s?.globalLightEnabled ?? false,
    globalLightIntensity: s?.globalLightIntensity ?? 1,
    globalLightColor: s?.globalLightColor ?? '#ffffff',
    globalLightAngle: s?.globalLightAngle ?? 45,
    ambientColor: s?.ambientColor ?? '#ffffff',
    ambientBrightness: s?.ambientBrightness ?? 1,
    ambientSaturation: s?.ambientSaturation ?? 1,
  };
});

// Fog config from current stage
const fogConfig = computed(() => {
  const s = map.currentStage;
  console.log('Current stage', s);
  return {
    id: s?.id ?? '',
    enabled: !!s?.fogEnabled,
    explorationEnabled: !!s?.fogExplorationEnabled,
    unexploredOpacity: s?.fogUnexploredOpacity ?? 0.95,
    exploredOpacity: s?.fogExploredOpacity ?? 0.6,
    colorHex: s?.fogColorHex ?? '#000000',
    resolution: s?.fogResolution ?? 64,
  };
});

// Current explored mask

type Preset = 'night' | 'sunrise' | 'day' | 'sunset';
async function applyPreset(mode: Preset) {
  const stage = map.currentStage;
  const campaignId = campaign.currentCampaignId;
  if (!stage?.id || !campaignId) return;
  const id = stage.id;
  // Build full payload from current stage to avoid overwriting other fields on PUT
  const base = {
    id,
    name: stage.name,
    width: stage.width,
    height: stage.height,
    level: stage.level,
    mediaFileId: stage.mediaFileId,
    globalLightEnabled: stage.globalLightEnabled ?? false,
    globalLightIntensity: stage.globalLightIntensity ?? 1,
    globalLightColor: stage.globalLightColor ?? '#ffffff',
    globalLightAngle: stage.globalLightAngle ?? 45,
    ambientColor: stage.ambientColor ?? '#ffffff',
    ambientBrightness: stage.ambientBrightness ?? 1,
    ambientSaturation: stage.ambientSaturation ?? 1,
    ambientVolume: stage.ambientVolume ?? 1,
  };
  let overrides;
  switch (mode) {
    case 'night':
      overrides = {
        globalLightEnabled: true,
        globalLightIntensity: 0.15,
        globalLightColor: '#2a4a8a',
        globalLightAngle: 300,
        ambientColor: '#ffffff',
        ambientBrightness: 0.45,
        ambientSaturation: 0.8,
      };
      break;
    case 'sunrise':
      overrides = {
        globalLightEnabled: true,
        globalLightIntensity: 0.55,
        globalLightColor: '#ff9040',
        globalLightAngle: 25,
        ambientColor: '#ffffff',
        ambientBrightness: 0.75,
        ambientSaturation: 1.2,
      };
      break;
    case 'sunset':
      overrides = {
        globalLightEnabled: true,
        globalLightIntensity: 0.4,
        globalLightColor: '#e8501a',
        globalLightAngle: 195,
        ambientColor: '#ffffff',
        ambientBrightness: 0.65,
        ambientSaturation: 1.25,
      };
      break;
    case 'day':
    default:
      overrides = {
        globalLightEnabled: true,
        globalLightIntensity: 1.0,
        globalLightColor: '#ffffff',
        globalLightAngle: 45,
        ambientColor: '#ffffff',
        ambientBrightness: 1.0,
        ambientSaturation: 1.0,
      };
      break;
  }
  const payload = { ...base, ...overrides };
  await map.saveStageConfig(payload, campaignId);
}

function openCampaignSettings() {
  dialog.showDialogComponent(CampaignSettingsDialog, () => {}, {
    campaignId: campaign.currentCampaignId,
  });
}

function handleSelect(id: string) {
  if (map.currentStage?.id) tokenStore.select(map.currentStage.id, id);
}
function handleMove(payload: { tokenId: string; x: number; y: number }) {
  if (map.currentStage?.id)
    tokenStore.updateTokenPosition(map.currentStage.id, payload.tokenId, payload.x, payload.y);
  if (map.currentStage?.id) tokenStore.scheduleUpdate(map.currentStage.id, payload.tokenId);
}
async function handleDelete(tokenId: string) {
  if (!map.currentStage?.id) return;
  const token = tokens.value.find((t) => t.id === tokenId);
  const characterId = token?.character?.id;
  await tokenStore.deleteToken(map.currentStage.id, tokenId);
  if (characterId) {
    fogOfWarRef.value?.clearCharacterExploration(characterId);
    await explorationHistoryStore.deleteExploration(characterId, map.currentStage.id);
  }
}

async function handleMoveFinal(payload: { tokenId: string; x: number; y: number }) {
  if (!map.currentStage?.id) return;

  tokenStore.updateTokenPosition(map.currentStage.id, payload.tokenId, payload.x, payload.y);
  await tokenStore.updateTokenNow(map.currentStage.id, payload.tokenId);
  await fogOfWarRef.value?.saveExplorationManual();

  // Check proximity triggers (only for owned tokens of current player)
  if (!isMJ.value) {
    const token = tokens.value.find((t) => t.id === payload.tokenId);
    const isOwned = token?.character?.owner?.id === currentUserId.value;
    if (isOwned) checkPinProximity(payload.tokenId, payload.x, payload.y);
  }
}
async function onDrop(e: DragEvent) {
  try {
    const dt = e.dataTransfer;
    if (!dt) return;
    const data = dt.getData('application/x-noctaris-character');
    if (!data) return;
    const { id } = JSON.parse(data);
    const stageEl = e.currentTarget as HTMLElement;
    const rect = stageEl.getBoundingClientRect();
    const localX = (e.clientX - rect.left) / scale.value;
    const localY = (e.clientY - rect.top) / scale.value;
    const { snapToGrid } = useGridSnap(
      () => GRID_SIZE.value,
      () => MAP_WIDTH.value,
      () => MAP_HEIGHT.value,
    );
    const { x, y } = snapToGrid(localX, localY);
    const stage = map.currentStage;
    const character = characterStore.getCharacters.find((c) => c.id === id);
    if (!stage || !character) return;
    await tokenStore.createToken(character.id, stage.id, {
      positionX: x,
      positionY: y,
      rotation: 0,
    });
  } catch (err) {
    console.log(err);
  }
}
</script>

<style scoped lang="scss">
.custom-dice-popup {
  background: #1e293b;
  border-radius: 8px;
  min-width: 220px;
}
.paused-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
  pointer-events: none;
}

.spawn-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  cursor: crosshair;

  .text-cream { color: #f0e4d2; }
}

.spawn-point-marker {
  position: absolute;
  transform: translate(-50%, -100%);
  cursor: grab;
  z-index: 500;
  pointer-events: all;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.6));
  transition: transform 80ms;

  &.dragging {
    cursor: grabbing;
    filter: drop-shadow(0 4px 8px rgba(255,220,0,0.5));
  }
}

.stage-portal {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 500;
  pointer-events: all;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  background: rgba(20, 20, 25, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 6px;
  padding: 6px 8px;
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);

  .portal-label {
    font-size: 10px;
    line-height: 1;
    white-space: nowrap;
  }

  .portal-delete-btn {
    opacity: 0;
    transition: opacity 120ms;
    position: absolute;
    top: -8px;
    right: -8px;
  }

  &.stage-portal--editable {
    cursor: grab;

    &:hover {
      border-color: rgba(255, 255, 255, 0.4);
    }

    &:hover .portal-delete-btn {
      opacity: 1;
    }
  }

  &.stage-portal--dragging {
    cursor: grabbing;
    border-color: rgba(255, 255, 255, 0.6);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.8);
  }
}

.map-ping {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 9000;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  animation: ping-fade 2.5s ease-out forwards;

  &::before {
    content: '';
    width: 20rem;
    height: 20rem;
    border-radius: 50%;
    border: 4px solid var(--ping-color);
    animation: ping-ripple 2.5s ease-out forwards;
  }

  .ping-label {
    font-size: 0.65rem;
    color: var(--ping-color);
    text-shadow: 0 0 4px rgba(0,0,0,0.8);
    white-space: nowrap;
  }
}

@keyframes ping-ripple {
  0%   { transform: scale(0.3); opacity: 1; }
  60%  { transform: scale(1.6); opacity: 0.5; }
  100% { transform: scale(2.2); opacity: 0; }
}
@keyframes ping-fade {
  0%   { opacity: 1; }
  70%  { opacity: 1; }
  100% { opacity: 0; }
}
</style>
