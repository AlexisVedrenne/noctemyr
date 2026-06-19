<template>
  <q-page class="game-page">
    <GameToolbar
      :campaignName="campaign.currentCampaign?.name ?? ''"
      :isMJ="isMJ"
      :status="campaignStatus"
      :statusColor="statusColor"
      :statusLabel="campaignStatusLabel"
      :activePanel="activePanel"
      :chatOpen="chatOpen"
      @back="router.push({ name: 'campaign' })"
      @changeStatus="changeStatus"
      @openPanel="openPanel"
      @openSettings="openCampaignSettings"
      @toggleFullscreen="toggleFullscreen"
    />

    <div class="canvas-container" ref="canvasContainerRef" :class="{ 'cursor-draw': drawingMode }">
      <div class="left-dock-group">
        <GameDayNightPanel :isMJ="isMJ" v-if="dayNightEnabled" />
        <GameWeatherPanel :isMJ="isMJ" v-if="campaignStatus !== 'Preparation'" />
        <GameToolDock
          :isMJ="isMJ"
          :isPreparation="campaignStatus === 'Preparation'"
          :addingPortal="addingPortal"
          :wallMode="wallMode"
          :wallSnapEnabled="wallSnapEnabled"
          :placingLight="placingLight"
          :showLightIcons="showLightIcons"
          :rulerMode="rulerMode"
          :drawingMode="drawingMode"
          :selectedWall="selectedWall"
          @applyPreset="applyPreset"
          @togglePortal="addingPortal = !addingPortal"
          @setWallMode="setWallMode"
          @toggleWallSnap="toggleWallSnap"
          @toggleLightPlacement="onToggleLightPlacement"
          @toggleLightIcons="showLightIcons = !showLightIcons"
          @toggleRuler="rulerMode = !rulerMode"
          @toggleDrawing="drawingMode = !drawingMode"
          @selectHand="onSelectHand"
          @updateWallSound="(wallId, preset) => { const stageId = map.currentStage?.id; if (stageId) void wallStore.updateWallSound(stageId, wallId, preset); }"
        />
      </div>

      <!-- Ephemeral overlays: ruler + remote rulers + drawings -->
      <svg
        v-if="(rulerMode && rulerSvgData) || remoteRulerSvgData.length > 0 || currentStrokeSvgPoints || strokesSvgData.length > 0"
        class="ruler-svg"
        style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;overflow:visible"
      >
        <!-- Local ruler -->
        <template v-if="rulerMode && rulerSvgData">
          <line
            :x1="rulerSvgData.sx1" :y1="rulerSvgData.sy1"
            :x2="rulerSvgData.sx2" :y2="rulerSvgData.sy2"
            :stroke="rulerColor" stroke-width="3" stroke-linecap="round" opacity="0.9"
          />
          <circle :cx="rulerSvgData.sx1" :cy="rulerSvgData.sy1" r="7" :fill="rulerColor" />
          <circle
            v-for="(dot, i) in rulerSvgData.stepDots" :key="i"
            :cx="dot.x" :cy="dot.y" r="4" :fill="rulerColor" opacity="0.9"
          />
          <circle :cx="rulerSvgData.sx2" :cy="rulerSvgData.sy2" r="7" :fill="rulerColor" />
          <text
            :x="rulerSvgData.midX" :y="rulerSvgData.midY - 10"
            text-anchor="middle"
            font-family="Inter, sans-serif" font-size="14" font-weight="700"
            :fill="rulerColor"
            paint-order="stroke" stroke="#080814" stroke-width="3" stroke-linejoin="round"
          >{{ rulerSvgData.cells.toFixed(1) }} c</text>
        </template>

        <!-- Remote rulers -->
        <template v-for="r in remoteRulerSvgData" :key="r.senderId">
          <line
            :x1="r.sx1" :y1="r.sy1" :x2="r.sx2" :y2="r.sy2"
            :stroke="r.senderColor" stroke-width="3" stroke-linecap="round"
            stroke-dasharray="8 5" opacity="0.75"
          />
          <circle :cx="r.sx1" :cy="r.sy1" r="7" :fill="r.senderColor" opacity="0.75" />
          <circle
            v-for="(dot, i) in r.stepDots" :key="i"
            :cx="dot.x" :cy="dot.y" r="4" :fill="r.senderColor" opacity="0.75"
          />
          <circle :cx="r.sx2" :cy="r.sy2" r="7" :fill="r.senderColor" opacity="0.75" />
          <text
            :x="r.midX" :y="r.midY - 10"
            text-anchor="middle"
            font-family="Inter, sans-serif" font-size="14" font-weight="700"
            :fill="r.senderColor"
            paint-order="stroke" stroke="#080814" stroke-width="3" stroke-linejoin="round"
          >{{ r.cells.toFixed(1) }} c</text>
          <text
            :x="r.midX" :y="r.midY + 6"
            text-anchor="middle"
            font-family="Inter, sans-serif" font-size="11" font-weight="600"
            :fill="r.senderColor"
            paint-order="stroke" stroke="#080814" stroke-width="2" stroke-linejoin="round"
          >{{ r.senderName }}</text>
        </template>

        <!-- Current drawing stroke (local, in progress) -->
        <polyline
          v-if="currentStrokeSvgPoints"
          :points="currentStrokeSvgPoints"
          :stroke="rulerColor"
          stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
          fill="none" opacity="0.9"
        />

        <!-- Completed strokes (local + remote, fade out over 30s) -->
        <polyline
          v-for="s in strokesSvgData"
          :key="s.id"
          :points="s.points"
          :stroke="s.color"
          stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
          fill="none"
          class="drawing-stroke"
        />
      </svg>

      <!-- Spawn overlay -->
      <div v-if="spawningTemplateId" class="spawn-overlay" @click="onSpawnClick">
        <q-icon name="mdi-shield-sword" size="48px" color="accent" class="q-mb-sm" />
        <div class="text-body2 text-cream">{{ $t('game.spawn.overlayText') }}</div>
        <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="spawningTemplateId = null" />
      </div>

      <!-- Give mode overlay -->
      <div v-if="giveModeState" class="spawn-overlay" @click="onGiveClick">
        <q-icon name="mdi-account-arrow-right" size="48px" color="accent" class="q-mb-sm" />
        <div class="text-body2 text-cream">{{ $t('game.giveMode.prefix') }}<strong>« {{ giveModeState.itemName }} »</strong></div>
        <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="cancelGive" />
      </div>

      <!-- Preparation overlay (joueurs uniquement) -->
      <div v-if="campaignStatus === 'Preparation' && !isMJ" class="status-overlay">
        <q-icon name="mdi-castle" size="72px" color="grey-5" />
        <div class="text-h5 text-grey-4 q-mt-md">{{ $t('game.overlay.preparationTitle') }}</div>
        <div class="text-body2 text-grey-6 q-mt-sm">{{ $t('game.overlay.preparationSub') }}</div>
      </div>

      <!-- Pause overlay (joueurs uniquement) — bloque les interactions sans fond noir -->
      <div v-if="campaignStatus === 'Paused' && !isMJ" class="status-overlay status-overlay--pause" />

      <!-- Ended overlay (joueurs uniquement) -->
      <div v-if="campaignStatus === 'Ended' && !isMJ" class="status-overlay">
        <q-icon name="mdi-flag-checkered" size="72px" color="grey-5" />
        <div class="text-h5 text-grey-4 q-mt-md">{{ $t('game.overlay.endedTitle') }}</div>
      </div>

      <PixiStage
        ref="pixiStageRef"
        :mapUrl="mapUrl"
        :mapWidth="MAP_WIDTH"
        :mapHeight="MAP_HEIGHT"
        :gridSize="GRID_SIZE"
        :showGrid="SHOW_GRID"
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
:viewerTokens="viewerTokens"
        :fogEnabled="fogConfig.enabled"
        :pins="visiblePins"
        :isPreparation="campaignStatus === 'Preparation'"
        :pinDragOverride="pinDrag.active ? { pinId: pinDrag.pinId, x: pinDrag.x, y: pinDrag.y } : null"
        :hoveredPinId="hoveredPinId"
        :fogConfig="{
          fogEnabled: fogConfig.enabled,
          fogExplorationEnabled: fogConfig.explorationEnabled,
          fogUnexploredOpacity: fogConfig.unexploredOpacity,
          fogExploredOpacity: fogConfig.exploredOpacity,
          fogColorHex: fogConfig.colorHex,
        }"
        :visionShapes="visionShapes"
        :lightShapes="visibleLightShapes"
        :mapStageId="fogConfig.id"
        :walls="walls"
        :wallMode="wallMode"
        :wallAnchor="drawingAnchor"
        :wallPreviewPos="wallPreviewPos"
        :wallSnapTarget="wallSnapTarget"
        :selectedWallId="selectedWallId"
        :dayNightEnabled="dayNightEnabled"
        :timeOfDay="timeOfDay"
        :staticLights="staticLights"
        :weatherType="map.currentStage?.weatherType ?? 'none'"
        :weatherIntensity="map.currentStage?.weatherIntensity ?? 0.5"
        :weatherWindAngle="map.currentStage?.weatherWindAngle"
        :speakingTokenIds="speakingTokenIds"
        @thunder="onThunder"
        @stage-ready="onStageReady"
      />

      <StageLoadingOverlay :visible="stageLoading" />

      <GameMapStage
        :stageStyle="mapStageStyle"
        :globalLightEnabled="lightProps.globalLightEnabled"
        :globalLightIntensity="lightProps.globalLightIntensity"
        :globalLightColor="lightProps.globalLightColor"
        :globalLightAngle="lightProps.globalLightAngle"
        @wheel="onWheel"
        @pointerdown="onPointerDownWrapped"
        @pointermove="onPointerMoveWrapped"
        @pointerup="onPointerUpWrapped"
        @drop="(e) => onDrop(e, snapToGrid, () => scale)"
        @click="onMapClick"
        @dblclick="onMapDblClick"
        @contextmenu.prevent="onMapContextMenu"
      >
        <div
          v-for="pin in radiusPins"
          :key="'radius-' + pin.id"
          class="pin-radius"
          :class="pin.triggerOnApproach ? 'pin-radius--approach' : 'pin-radius--click'"
          :style="{
            left: pin.posX + 'px',
            top: pin.posY + 'px',
            width: (2 * Math.max(pin.triggerRadius, 0.5) * GRID_SIZE) + 'px',
            height: (2 * Math.max(pin.triggerRadius, 0.5) * GRID_SIZE) + 'px',
          }"
        />

        <div
          v-for="ping in activePings"
          :key="ping.id"
          class="map-ping"
          :style="{ left: ping.x + 'px', top: ping.y + 'px', '--ping-color': ping.color }"
        >
          <span class="ping-label">{{ ping.senderName }}</span>
        </div>
      </GameMapStage>

      <!-- Combat token overlays -->
      <template v-if="combatStore.hasActiveSession">
        <div
          v-for="overlay in combatTokenOverlays"
          :key="'combat-' + overlay.key"
          class="combat-overlay"
          :class="{
            'combat-overlay--active': overlay.isActive,
            'combat-overlay--target': overlay.isTarget,
          }"
          :style="{
            left: overlay.screenX + 'px',
            top: overlay.screenY + 'px',
            width: overlay.widthPx + 'px',
            height: overlay.heightPx + 'px',
          }"
        >
          <q-icon
            v-if="overlay.isActive"
            name="mdi-crown"
            class="combat-crown"
          />
        </div>
      </template>

      <!-- Spawn point marker — preparation only -->
      <div
        v-if="isMJ && map.currentStage && campaignStatus === 'Preparation'"
        class="spawn-point-marker"
        :class="{ dragging: draggingSpawn }"
        :style="{
          left: (pan.x + (tempSpawnX ?? map.currentStage.spawnPointX ?? 0) * scale) + 'px',
          top: (pan.y + (tempSpawnY ?? map.currentStage.spawnPointY ?? 0) * scale) + 'px',
        }"
        @pointerdown.stop="onSpawnPointerDown"
      >
        <q-icon name="mdi-map-marker-star" size="28px" color="yellow" />
        <q-tooltip>{{ $t('game.overlay.spawnMarkerTooltip') }}</q-tooltip>
      </div>

      <PortalLayer
        :portals="visiblePortals"
        :isMJ="isMJ"
        :isPreparation="campaignStatus === 'Preparation'"
        :pan="pan"
        :scale="scale"
        :addingPortal="addingPortal"
        :portalDialog="portalDialog"
        :editingPortal="editingPortal"
        :draggingPortalId="draggingPortalId"
        :draggingPortalPos="draggingPortalPos"
        :portalForm="portalForm"
        :portalTargetOptions="portalTargetOptions"
        :portalReturnOptions="portalReturnOptions"
        :portalIconOptions="portalIconOptions"
        @portalClick="onPortalClick"
        @portalPointerDown="onPortalPointerDown"
        @deletePortal="onDeletePortal"
        @editPortal="onEditPortal"
        @portalPlacementClick="onPortalPlacementClick"
        @cancelAddPortal="addingPortal = false"
        @cancelPortalDialog="editingPortal = null; portalDialog = false"
        @confirmCreatePortal="onConfirmCreatePortal"
        @update:portalDialog="portalDialog = $event"
        @update:portalForm="(v) => Object.assign(portalForm, v)"
      />

      <!-- Light source markers (MJ only, masquables) -->
      <template v-if="isMJ && showLightIcons">
        <div
          v-for="light in staticLights"
          :key="'light-' + light.id"
          class="light-marker"
          :class="{
            'light-marker--inactive': !light.isActive,
            'light-marker--editing': placingLight,
            'light-marker--dragging': draggingLight?.id === light.id,
          }"
          :style="{
            left: (pan.x + (draggingLight?.id === light.id ? draggingLight.currentX : light.positionX) * scale) + 'px',
            top: (pan.y + (draggingLight?.id === light.id ? draggingLight.currentY : light.positionY) * scale) + 'px',
            '--light-color': light.colorHex,
          }"
          @pointerdown.stop="onLightPointerDown($event, light)"
          @dblclick.stop="onLightMarkerDblClick(light)"
          @contextmenu.stop.prevent="onLightRightClick(light)"
        >
          <q-icon name="mdi-lightbulb" size="16px" />
          <q-tooltip v-if="light.label">{{ light.label }}</q-tooltip>
        </div>
      </template>

      <!-- Door buttons (tous modes pour MJ, hors préparation pour joueurs) -->
      <template v-if="isMJ || campaignStatus !== 'Preparation'">
        <div
          v-for="door in doorButtonList"
          :key="'door-' + door.id"
          class="door-btn"
          :class="{ 'door-btn--locked': door.isDoorLocked, 'door-btn--open': door.isDoorOpen, 'door-btn--prep': campaignStatus === 'Preparation' }"
          :style="{ left: door.sx + 'px', top: door.sy + 'px' }"
          @click.stop="campaignStatus !== 'Preparation' ? onDoorClick(door.id, door.isDoorOpen, door.isDoorLocked) : undefined"
          @dblclick.stop.prevent="isMJ && campaignStatus === 'Preparation' ? onWallDblClick(door.id) : undefined"
          @contextmenu.stop.prevent="isMJ ? onDoorRightClick(door.id) : undefined"
        >
          <q-icon
            :name="door.isDoorOpen ? 'mdi-door-open' : 'mdi-door-closed'"
            size="20px"
            :color="door.isDoorLocked ? 'red-4' : 'yellow-6'"
          />
          <q-icon v-if="door.isDoorLocked" name="mdi-lock" size="10px" color="red-4" class="door-lock-badge" />
          <q-tooltip>
            {{ campaignStatus === 'Preparation' ? $t('game.door.tooltipPrep') : door.isDoorLocked ? $t('game.door.tooltipLocked') : door.isDoorOpen ? $t('game.door.tooltipClose') : $t('game.door.tooltipOpen') }}
          </q-tooltip>
        </div>

        <div
          v-for="win in windowButtonList"
          :key="'window-' + win.id"
          class="door-btn door-btn--window"
          :class="{ 'door-btn--open': win.isDoorOpen, 'door-btn--prep': campaignStatus === 'Preparation' }"
          :style="{ left: win.sx + 'px', top: win.sy + 'px' }"
          @click.stop="campaignStatus !== 'Preparation' ? onWindowClick(win.id) : undefined"
          @dblclick.stop.prevent="isMJ && campaignStatus === 'Preparation' ? onWallDblClick(win.id) : undefined"
        >
          <q-icon
            :name="win.isDoorOpen ? 'mdi-window-open-variant' : 'mdi-window-closed-variant'"
            size="18px"
            color="blue-3"
          />
          <q-tooltip>{{ campaignStatus === 'Preparation' ? $t('game.door.tooltipPrep') : win.isDoorOpen ? $t('game.door.tooltipWindowClose') : $t('game.door.tooltipWindowOpen') }}</q-tooltip>
        </div>
      </template>

      <!-- Scene name + stage selector -->
      <div class="overlay-top-center text-grey-3">
        <div class="row justify-center">
          <q-badge outline color="grey-7">{{ $t('game.sceneBadge') }} {{ mapData.name }}</q-badge>
        </div>
        <div v-if="isMJ" class="row justify-center q-mt-xs">
          <q-select
            dense outlined options-dense
            v-model="map.currentStageLevel"
            :options="stageOptions"
            emit-value map-options
            style="min-width: 220px"
          />
        </div>
      </div>

      <!-- Zoom controls -->
      <div class="overlay-bottom-right column items-center q-gutter-xs">
        <q-btn dense round outline icon="remove" color="accent" @click="zoomOut" />
        <q-badge color="grey-8">{{ Math.round(zoom * 100) }}%</q-badge>
        <q-btn dense round outline icon="add" color="accent" @click="zoomIn" />
      </div>
    </div>

    <GameSidePanel
      v-model="panelOpen"
      :activePanel="activePanel"
      :panelTitle="panelTitle"
      :isMJ="isMJ"
      :stageId="map.currentStage?.id ?? ''"
      ref="sidePanelRef"
      @close="closePanel"
      @startPlacingPin="placingPin = true; closePanel()"
      @startSpawning="onStartSpawning"
    />

    <!-- Floating chat panel -->
    <Transition name="chat-slide">
      <div v-if="chatPanelOpen" class="floating-chat">
        <div class="floating-chat__header">
          <div class="row items-center q-gutter-sm">
            <q-icon name="chat" size="16px" />
            <span class="text-subtitle2">Chat</span>
          </div>
          <div class="row items-center q-gutter-xs">
            <q-btn dense flat round icon="mdi-dice-d20" color="accent" @click="chatPanelRef?.quickRoll('1d20', false)">
              <q-tooltip>{{ $t('game.chat.roll1d20') }}</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-dice-6" color="accent" @click="chatPanelRef?.quickRoll('1d6', false)">
              <q-tooltip>{{ $t('game.chat.roll1d6') }}</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-eye-off" color="deep-purple-3" @click="chatPanelRef?.quickRoll('1d20', true)">
              <q-tooltip>{{ $t('game.chat.secretRoll1d20') }}</q-tooltip>
            </q-btn>
            <q-btn dense flat round icon="mdi-dice-multiple" color="primary">
              <q-tooltip>{{ $t('game.chat.customFormula') }}</q-tooltip>
              <q-menu anchor="bottom right" self="top right" :offset="[0, 4]" @hide="resetCustomDice">
                <div class="custom-dice-popup">
                  <div class="cdp-bar" />
                  <div class="cdp-header">
                    <div class="cdp-header-icon">
                      <q-icon name="mdi-dice-multiple" size="14px" />
                    </div>
                    <span class="cdp-title">{{ $t('game.chat.customFormula') }}</span>
                  </div>
                  <div class="cdp-body">
                    <div class="cdp-inputs-row">
                      <q-input
                        :model-value="customDice.count"
                        @update:model-value="(v) => (customDice.count = v as never)"
                        type="number" dense outlined dark color="primary"
                        :label="$t('game.chat.dicesLabel')" class="cdp-input" :min="1" :max="100"
                      />
                      <span class="cdp-sep">d</span>
                      <q-input
                        :model-value="customDice.sides"
                        @update:model-value="(v) => (customDice.sides = v as never)"
                        type="number" dense outlined dark color="primary"
                        :label="$t('game.chat.facesLabel')" class="cdp-input" :min="2" :max="1000"
                      />
                      <span class="cdp-sep">±</span>
                      <q-input
                        :model-value="customDice.modifier"
                        @update:model-value="(v) => (customDice.modifier = v as never)"
                        type="number" dense outlined dark color="primary"
                        :label="$t('game.chat.modLabel')" class="cdp-input"
                      />
                    </div>
                    <div class="cdp-formula">{{ customDiceFormula }}</div>
                    <div class="cdp-toggle-row">
                      <q-toggle
                        :model-value="customDice.secret"
                        @update:model-value="(v) => (customDice.secret = v as never)"
                        dense color="secondary" :label="$t('game.chat.secretToggle')"
                        class="cdp-toggle-label"
                      />
                    </div>
                    <button
                      class="cdp-roll-btn"
                      :class="{ 'cdp-roll-btn--secret': customDice.secret }"
                      :disabled="!customDiceValid"
                      @click="rollCustomDice(); $event.stopPropagation()"
                      v-close-popup
                    >
                      <q-icon :name="customDice.secret ? 'mdi-eye-off' : 'mdi-dice-d20'" size="15px" />
                      {{ customDice.secret ? $t('game.chat.rollSecretBtn') : $t('game.chat.rollBtn') }}
                    </button>
                  </div>
                </div>
              </q-menu>
            </q-btn>
            <q-separator vertical spaced color="white" style="opacity: 0.15" />
            <q-btn dense flat round icon="close" color="grey-5" @click="chatOpen = false" />
          </div>
        </div>
        <q-separator color="white" style="opacity: 0.08" />
        <GameChatPanel ref="chatPanelRef" :isMJ="isMJ" />
      </div>
    </Transition>

    <CharacterSheetDialog
      v-if="selectedToken?.character"
      v-model="sheetPanelOpen"
      :position="combatStore.hasActiveSession ? 'left' : 'standard'"
      :character="selectedToken.character"
      :is-m-j="isMJ"
      :current-user-id="currentUserId"
      :campaign-characters="characterStore.getCharacters"
      :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
      :campaign-id="campaign.currentCampaignId ?? null"
      :in-combat="combatStore.hasActiveSession"
      :is-my-turn="isSelectedTokenTurn"
      :target="combatTarget"
    />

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
      @openWardrobe="onOpenWardrobe"
    />

    <WardrobePanel
      v-if="wardrobeState.token"
      :characterId="wardrobeState.token.character!.id"
      :position="wardrobeState.position"
      :currentSkinId="wardrobeState.token.character?.tokenMediaFileId"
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
      @created="lightEditorOpen = false"
      @updated="lightEditorOpen = false"
      @deleted="lightEditorOpen = false"
    />

    <WallSoundDialog
      v-model="wallSoundDialogOpen"
      :wall="wallSoundDialogWall"
      @updateSound="(wallId, preset) => { const stageId = map.currentStage?.id; if (stageId) void wallStore.updateWallSound(stageId, wallId, preset); }"
    />

    <ChatMessageToast
      :toasts="chatToasts"
      @open="chatOpen = true"
      @dismiss="dismissChatToast"
    />

    <GameConnectedPlayersPanel
      :speakingUserIds="speakingUserIds"
      :micEnabled="micEnabled"
      :availableDevices="availableDevices"
      :selectedDeviceId="selectedDeviceId"
      @toggle-mic="handleToggleMic"
      @device-change="(id) => void setDevice(id)"
    />
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useScreen } from 'src/composables/useScreen';
import { api } from 'src/boot/axios';
import { GameStore } from 'src/stores/game';
import { ChatStore } from 'src/stores/chat';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { ConditionStore } from 'src/stores/condition';
import { MapPinStore } from 'src/stores/mapPin';
import { InventoryStore } from 'src/stores/inventory';
import session from 'src/plugin/localStorage';
import dialog from 'src/plugin/dialog';
import { useGridSnap } from 'src/composables/useGridSnap';
import { usePanZoom } from 'src/composables/usePanZoom';
import { useVision } from 'src/composables/useVision';
import { useRealtimeTokens } from 'src/composables/useRealtimeTokens';
import { useRealtimeCampaign } from 'src/composables/useRealtimeCampaign';
import { useRealtimeStageUpdates } from 'src/composables/useRealtimeMapStages';
import { useRealtimeCombat } from 'src/composables/useRealtimeCombat';
import { useRealtimeJournal } from 'src/composables/useRealtimeJournal';
import { useLightPresets } from 'src/composables/useLightPresets';
import { useCustomDice } from 'src/composables/useCustomDice';
import { usePingSystem } from 'src/composables/usePingSystem';
import { useSpawnSystem } from 'src/composables/useSpawnSystem';
import { usePortalManagement } from 'src/composables/usePortalManagement';
import { useWallEditor } from 'src/composables/useWallEditor';
import { useGiveMode } from 'src/composables/useGiveMode';
import { useRealtimeWalls } from 'src/composables/useRealtimeWalls';
import { useRealtimeLights } from 'src/composables/useRealtimeLights';
import { useAmbientAudio } from 'src/composables/useAmbientAudio';
import { usePlaylistAudio } from 'src/composables/usePlaylistAudio';
import { useWeatherAudio } from 'src/composables/useWeatherAudio';
import { useLocalAudioMix } from 'src/composables/useLocalAudioMix';
import type { WeatherType } from 'src/pixi/WeatherLayer';
import { PlaylistStore } from 'src/stores/playlist';
import { WallStore } from 'src/stores/wall';
import { LightSourceStore } from 'src/stores/lightSource';
import { usePinInteraction } from 'src/composables/usePinInteraction';
import { useTokenInteraction } from 'src/composables/useTokenInteraction';
import { useGameKeyboard } from 'src/composables/useGameKeyboard';
import { useGameRealtimeHandlers } from 'src/composables/useGameRealtimeHandlers';
import { useMicDetection } from 'src/composables/useMicDetection';
import { useSharedRuler } from 'src/composables/useSharedRuler';
import { useDrawingTool } from 'src/composables/useDrawingTool';
import { useDoorSound } from 'src/composables/useDoorSound';
import { useDiceSound } from 'src/composables/useDiceSound';
import { realtime } from 'src/boot/realtime';
import GameMapStage from 'src/components/game/GameMapStage.vue';
import GameToolbar from 'src/components/game/GameToolbar.vue';
import GameToolDock from 'src/components/game/GameToolDock.vue';
import GameDayNightPanel from 'src/components/game/GameDayNightPanel.vue';
import GameWeatherPanel from 'src/components/game/GameWeatherPanel.vue';
import GameSidePanel from 'src/components/game/GameSidePanel.vue';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';
import GameConnectedPlayersPanel from 'src/components/game/GameConnectedPlayersPanel.vue';
import ChatMessageToast from 'src/components/game/ChatMessageToast.vue';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import PortalLayer from 'src/components/game/PortalLayer.vue';
import TokenRadialMenu from 'src/components/game/TokenRadialMenu.vue';
import WardrobePanel from 'src/components/game/WardrobePanel.vue';
import MapPinEditor from 'src/components/game/MapPinEditor.vue';
import MapPinViewer from 'src/components/game/MapPinViewer.vue';
import LightSourceDialog from 'src/components/game/LightSourceDialog.vue';
import WallSoundDialog from 'src/components/game/WallSoundDialog.vue';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import PixiStage from 'src/components/game/PixiStage.vue';
import StageLoadingOverlay from 'src/components/game/StageLoadingOverlay.vue';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { PixiStageApi } from 'src/composables/useTokenInteraction';
import { isVisionOccluded } from 'src/pixi/visionRaycasting';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'packs' | 'inspector' | 'chat' | 'playlist' | null;

// Refs
const pixiStageRef = ref<PixiStageApi | null>(null);
const canvasContainerRef = ref<HTMLElement | null>(null);
const stageLoading = ref(true);
const speakingUserIds = ref<Set<string>>(new Set());
const speakingTokenIds = ref<Map<string, string>>(new Map()); // tokenId → color
const _speakingUserTokenMap = ref<Map<string, string>>(new Map()); // userId → tokenId
let stageReadyTimeout: ReturnType<typeof setTimeout> | null = null;
const sidePanelRef = ref<InstanceType<typeof GameSidePanel> | null>(null);
const chatPanelRef = ref<InstanceType<typeof GameChatPanel> | null>(null);

// Stores
const game = GameStore();
const campaign = CampaignStore();
const map = MapStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
const conditionStore = ConditionStore();
const combatStore = CombatStore();
const encounterStore = EncounterStore();
const pinStore = MapPinStore();
const wallStore = WallStore();
const inventoryStore = InventoryStore();
const lightSourceStore = LightSourceStore();
const chatStore = ChatStore();
const playlistStore = PlaylistStore();

const { t } = useI18n();

// Route / router
const route = useRoute();
const router = useRouter();
const { isMobile } = useScreen();

if (isMobile.value) {
  void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
}
watch(isMobile, (val) => {
  if (val) void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
});

// Identity
const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
const currentUserId = computed(() => session.getUser()?.id ?? null);

// Campaign status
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
    case 'Preparation': return t('campaign.card.statusPrep');
    case 'Active': return t('campaign.card.statusActive');
    case 'Paused': return t('campaign.card.statusPaused');
    case 'Ended': return t('campaign.card.statusEnded');
    default: return campaignStatus.value;
  }
});
async function changeStatus(status: string) {
  if (!campaign.currentCampaignId) return;
  await campaign.updateStatus(campaign.currentCampaignId, status);
}

// Map dimensions
const MAP_WIDTH = computed(() => map.mapWidth);
const MAP_HEIGHT = computed(() => map.mapHeight);
const GRID_SIZE = computed(() => map.gridSize);
const SHOW_GRID = computed(() => map.showGrid);
const mapUrl = computed(() => map.mapUrl);
const mapData = computed(() => ({ name: map.currentMap?.name ?? 'Scéne', gridSize: map.gridSize }));
const stageOptions = computed(() =>
  map.sortedStages.map((s) => ({ label: `${s.name} (niv. ${s.level})`, value: s.level })),
);

// Pan & zoom
const { zoom, scale, pan, stageStyle, onWheel, onPointerDown, onPointerMove, onPointerUp, zoomIn, zoomOut, fitView, centerOn, smoothCenterOn } =
  usePanZoom(() => MAP_WIDTH.value, () => MAP_HEIGHT.value);

// Grid snap
const { snapToGrid, clampToStage } = useGridSnap(
  () => GRID_SIZE.value,
  () => MAP_WIDTH.value,
  () => MAP_HEIGHT.value,
  () => campaign.tokenSnapEnabled,
);

// Tokens & vision
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));

const { visionShapes, visibleLightShapes, visibleTokenIds, viewerTokens } = useVision(
  () => tokens.value,
  () => isMJ.value,
  () => currentUserId.value,
  () => tokenStore.selected.tokenId,
  () => GRID_SIZE.value,
  () => walls.value,
);

const visiblePortals = computed(() => {
  const all = map.currentStage?.portals ?? [];
  if (isMJ.value) return all;
  const shapes = visionShapes.value;
  return all.filter((p) =>
    shapes.some((s) => {
      const dx = p.posX - s.cx;
      const dy = p.posY - s.cy;
      return dx * dx + dy * dy <= s.radius * s.radius;
    }),
  );
});

const selectedTokenCharacter = computed(() => {
  const id = tokenStore.selected.tokenId;
  if (!id) return null;
  return tokens.value.find((t) => t.id === id)?.character ?? null;
});

// Character sheet left panel
const selectedToken = computed(() => {
  const id = tokenStore.selected.tokenId;
  if (!id) return null;
  return tokens.value.find((t) => t.id === id) ?? null;
});

const sheetPanelOpen = ref(false);
watch(() => tokenStore.selected.tokenId, (id) => {
  if (!id) { sheetPanelOpen.value = false; return; }
  if (combatStore.hasActiveSession) {
    sheetPanelOpen.value = !!(tokens.value.find((t) => t.id === id)?.character);
  }
});

// const selectedTokenCanEdit = computed(() =>
//   isMJ.value || selectedToken.value?.character?.owner?.id === currentUserId.value,
// );

const isSelectedTokenTurn = computed(() => {
  const active = combatStore.activeParticipant;
  return !!active && active.tokenId === selectedToken.value?.id;
});

const combatTarget = computed((): CombatTarget | null => {
  const id = combatStore.targetParticipantId;
  if (!id) return null;
  const p = combatStore.orderedParticipants.find((x) => x.id === id);
  if (!p) return null;
  const token = tokens.value.find((t) => t.id === p.tokenId);
  const rawSheet = token?.character?.sheetData;
  let defense: number | undefined;
  let sheetHp: number | undefined;
  let sheetMaxHp: number | undefined;
  if (rawSheet) {
    try {
      const parsed = JSON.parse(rawSheet) as Record<string, unknown>;
      defense = parsed.defense as number | undefined;
      sheetHp = parsed.pvCurrent as number | undefined;
      sheetMaxHp = parsed.pvMax as number | undefined;
    } catch { /* */ }
  }
  const characterId = token?.character?.id ?? p.characterId;
  return {
    participantId: id,
    ...(characterId ? { characterId } : {}),
    name: p.name,
    defense,
    currentHp: sheetHp ?? p.currentHp,
    maxHp: sheetMaxHp ?? p.maxHp,
  };
});

// Combat token overlays
const combatTokenOverlays = computed(() => {
  if (!combatStore.hasActiveSession || !combatStore.session) return [];
  return combatStore.orderedParticipants
    .map((p, idx) => {
      if (!p.tokenId) return null;
      const token = tokens.value.find((t) => t.id === p.tokenId);
      if (!token) return null;
      const wCells = token.character.tokenWidthCells ?? 1;
      const hCells = token.character.tokenHeightCells ?? 1;
      return {
        key: p.id,
        screenX: pan.x + token.positionX * scale.value,
        screenY: pan.y + token.positionY * scale.value,
        widthPx: wCells * GRID_SIZE.value * scale.value,
        heightPx: hCells * GRID_SIZE.value * scale.value,
        isActive: idx === (combatStore.session?.currentTurnIndex ?? -1),
        isTarget: p.id === combatStore.targetParticipantId,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
});

// Light & fog from stage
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
const fogConfig = computed(() => {
  const s = map.currentStage;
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

// Helper
function screenToWorld(clientX: number, clientY: number) {
  const rect = canvasContainerRef.value?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return { x: (clientX - rect.left - pan.x) / scale.value, y: (clientY - rect.top - pan.y) / scale.value };
}

// suppress-next-click shared between pin and token drag
let suppressNextClick = false;
function setSuppressNextClick(v: boolean) { suppressNextClick = v; }

// Composables
const { applyPreset } = useLightPresets();

const { customDice, customDiceFormula, customDiceValid, resetCustomDice, rollCustomDice } =
  useCustomDice((f, s) => chatPanelRef.value?.quickRoll(f, s));

const { activePings, spawnPing, startPingTimer, updatePing, cancelPing } = usePingSystem(
  () => map.currentStage?.id,
  () => pan,
  () => scale.value,
);

const { spawningTemplateId, draggingSpawn, tempSpawnX, tempSpawnY, onStartSpawning, onSpawnClick, onSpawnPointerDown } =
  useSpawnSystem(() => pan, () => scale.value, () => canvasContainerRef.value);

const {
  addingPortal, portalDialog, editingPortal, draggingPortalId, draggingPortalPos, portalForm,
  portalTargetOptions, portalReturnOptions, portalIconOptions,
  onPortalPlacementClick, onConfirmCreatePortal, onDeletePortal, onPortalPointerDown, onPortalClick, onEditPortal,
} = usePortalManagement(
  () => pan,
  () => scale.value,
  () => isMJ.value,
  () => campaignStatus.value,
  () => canvasContainerRef.value,
);

const {
  wallMode, drawingAnchor, previewPos: wallPreviewPos,
  selectedWallId, wallSnapEnabled, snapTargetPos: wallSnapTarget,
  setWallMode, cancelDrawing: cancelWallDrawing, onWallMouseMove, onWallClick, onWallEscape,
  startWallDragSetup, deleteSelectedWall, toggleWallSnap, snapPoint: snapWallPoint,
} = useWallEditor(() => map.currentStage?.id, () => GRID_SIZE.value);

const { playDoorSound } = useDoorSound();
const { playDiceSound } = useDiceSound();

useRealtimeWalls(() => map.currentStage?.id ?? null, {
  onDoorToggled: (wall, isOpening) => playDoorSound(wall.soundPreset, isOpening),
});

const walls = computed(() => wallStore.getByStage(map.currentStage?.id ?? ''));
const selectedWall = computed(() =>
  selectedWallId.value ? walls.value.find((w) => w.id === selectedWallId.value) ?? null : null,
);

const { giveModeState, cancelGive } = useGiveMode();

// Ruler
const rulerMode = ref(false);
const rulerStart = ref<{ x: number; y: number } | null>(null);
const rulerEnd = ref<{ x: number; y: number } | null>(null);
const rulerColor = computed(() => {
  const p = campaign.currentPlayers.find((pl) => pl.id === currentUserId.value);
  return (p?.color && p.color !== '') ? p.color : '#FFD166';
});

const { remoteRulerSvgData, setRemoteRuler } = useSharedRuler(
  () => pan,
  () => scale.value,
  () => GRID_SIZE.value,
);

const {
  drawingMode, isDrawing,
  startDrawing, continueDrawing, finishDrawing, cancelDrawing,
  spawnStroke: spawnRemoteStroke,
  strokesSvgData, currentStrokeSvgPoints,
} = useDrawingTool(() => pan, () => scale.value);

// Mutual exclusion: ruler and drawing modes
watch(drawingMode, (v) => {
  if (v) rulerMode.value = false;
  if (!v) cancelDrawing();
});
watch(rulerMode, (v) => {
  if (v && drawingMode.value) drawingMode.value = false;
});

let _lastRulerSend = 0;

function onSelectHand() {
  rulerMode.value = false;
  drawingMode.value = false;
  wallMode.value = null;
  placingLight.value = false;
}
const rulerSvgData = computed(() => {
  const s = rulerStart.value, e = rulerEnd.value;
  if (!s || !e) return null;
  const sc = scale.value;
  const sx1 = pan.x + s.x * sc, sy1 = pan.y + s.y * sc;
  const sx2 = pan.x + e.x * sc, sy2 = pan.y + e.y * sc;
  const dx = e.x - s.x, dy = e.y - s.y;
  const dist = Math.hypot(dx, dy);
  const cells = dist / GRID_SIZE.value;
  const stepDots: { x: number; y: number }[] = [];
  if (dist > 1) {
    const numSteps = Math.floor(cells);
    for (let i = 1; i <= numSteps; i++) {
      const t = (i * GRID_SIZE.value) / dist;
      stepDots.push({ x: pan.x + (s.x + dx * t) * sc, y: pan.y + (s.y + dy * t) * sc });
    }
  }
  return { sx1, sy1, sx2, sy2, cells, stepDots, midX: (sx1 + sx2) / 2, midY: (sy1 + sy2) / 2 };
});

// Wall sound dialog
const wallSoundDialogOpen = ref(false);
const wallSoundDialogWall = ref<WallDto | null>(null);

function onWallDblClick(wallId: string): void {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const wall = wallStore.getByStage(stageId).find((w) => w.id === wallId);
  if (!wall || (wall.type !== 'door' && wall.type !== 'window')) return;
  wallSoundDialogWall.value = wall;
  wallSoundDialogOpen.value = true;
}

// Light placement
const placingLight = ref(false);
const showLightIcons = ref(true);
const lightEditorOpen = ref(false);
const editingLight = ref<LightSourceDto | null>(null);
const pendingLightPos = ref<{ x: number; y: number } | null>(null);

const draggingLight = ref<{
  id: string;
  startScreenX: number;
  startScreenY: number;
  origX: number;
  origY: number;
  currentX: number;
  currentY: number;
  didDrag: boolean;
} | null>(null);

function onToggleLightPlacement() { placingLight.value = !placingLight.value; }

function onLightMarkerDblClick(light: LightSourceDto) {
  editingLight.value = light;
  pendingLightPos.value = null;
  lightEditorOpen.value = true;
}

async function onLightRightClick(light: LightSourceDto) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await lightSourceStore.updateLight(stageId, light.id, { isActive: !light.isActive });
}

function onLightPointerDown(e: PointerEvent, light: LightSourceDto) {
  e.stopPropagation();
  const dl = {
    id: light.id,
    startScreenX: e.clientX,
    startScreenY: e.clientY,
    origX: light.positionX,
    origY: light.positionY,
    currentX: light.positionX,
    currentY: light.positionY,
    didDrag: false,
  };
  draggingLight.value = dl;

  const onMove = (me: MouseEvent) => {
    const dx = (me.clientX - dl.startScreenX) / scale.value;
    const dy = (me.clientY - dl.startScreenY) / scale.value;
    if (!dl.didDrag && Math.hypot(me.clientX - dl.startScreenX, me.clientY - dl.startScreenY) > 5) {
      dl.didDrag = true;
    }
    dl.currentX = dl.origX + dx;
    dl.currentY = dl.origY + dy;
    draggingLight.value = { ...dl };
  };

  const onUp = async () => {
    window.removeEventListener('mousemove', onMove);
    const state = draggingLight.value;
    draggingLight.value = null;
    if (!state?.didDrag) return;
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    await lightSourceStore.updateLight(stageId, state.id, { positionX: state.currentX, positionY: state.currentY });
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', () => { void onUp(); }, { once: true });
}

// DayNight
const timeOfDay = ref<number>(map.currentStage?.timeOfDay ?? 12);
watch(() => map.currentStage?.timeOfDay, (t) => { if (t !== undefined) timeOfDay.value = t; }, { immediate: true });
useRealtimeLights(() => map.currentStage?.id ?? null, (t) => { timeOfDay.value = t; });
const dayNightEnabled = computed(() => map.currentStage?.dayNightEnabled ?? false);
const staticLights = computed(() => lightSourceStore.getByStage(map.currentStage?.id ?? ''));

// Ambient audio
const { playStage: playAmbientStage, stopAll: stopAmbientAudio, setVolume: setAmbientVolume } = useAmbientAudio();
const { play: playPlaylistTrack, stop: stopPlaylistAudio, setVolume: setPlaylistVolume } = usePlaylistAudio();
const { play: playWeather, stopAll: stopWeatherAudio, setVolume: setWeatherVolume, playThunder } = useWeatherAudio();
const { musicVolume, ambientVolume: localAmbientVolume, weatherVolume: localWeatherVolume } = useLocalAudioMix();

// Watch on audio source fields (not the full object) — avoids restarting audio on every
// StageUpdated (day/night, fog, grid…). Fires only when the stage changes or its audio source changes.
watch(
  () => [
    map.currentStage?.id ?? null,
    map.currentStage?.ambientAudioFileId ?? null,
    map.currentStage?.ambientAudioYoutubeUrl ?? null,
  ] as const,
  ([id]) => {
    const stage = map.currentStage;
    if (id && stage) playAmbientStage(stage);
    else stopAmbientAudio();
  },
);

// Weather restart on stage switch (weatherType watcher below handles mid-stage changes).
watch(
  () => map.currentStage?.id,
  (id) => {
    const stage = map.currentStage;
    if (id && stage) {
      playWeather(
        (stage.weatherType ?? 'none') as WeatherType,
        stage.weatherSoundEnabled ?? true,
        stage.weatherSoundVolume ?? 0.5,
        localWeatherVolume.value,
      );
    } else {
      stopWeatherAudio();
    }
  },
);
watch(localAmbientVolume, (v) => setAmbientVolume(v), { immediate: true });
watch(musicVolume, (v) => setPlaylistVolume(v), { immediate: true });
watch(localWeatherVolume, (v) => {
  const stage = map.currentStage;
  if (stage) setWeatherVolume(stage.weatherSoundVolume ?? 0.5, v);
}, { immediate: true });

// patchStageWeather mutes the stage in-place → currentStage reference unchanged → must
// watch weatherType as a primitive to catch quick-panel changes without a full fetchAll
watch(
  () => map.currentStage?.weatherType,
  () => {
    const stage = map.currentStage;
    if (!stage) return;
    playWeather(
      (stage.weatherType ?? 'none') as WeatherType,
      stage.weatherSoundEnabled ?? true,
      stage.weatherSoundVolume ?? 0.5,
      localWeatherVolume.value,
    );
  },
);

function onThunder(): void {
  const stage = map.currentStage;
  if (!stage?.weatherSoundEnabled) return;
  playThunder(stage.weatherSoundVolume ?? 0.5, localWeatherVolume.value);
}

// Playlist auto-advance (MJ only): when track ends with loopPlaylist, broadcast next
function onPlaylistTrackEnded() {
  if (!isMJ.value || !playlistStore.loopPlaylist || !playlistStore.currentTrack) return;
  const track = playlistStore.currentTrack;
  const pl = playlistStore.playlists
    .find((p) => p.tracks.some((t) => t.id === track.id));
  if (!pl) return;
  const sorted = [...pl.tracks].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((t) => t.id === track.id);
  const next = sorted[(idx + 1) % sorted.length];
  if (next && campaign.currentCampaignId) {
    void playlistStore.broadcastPlay(
      campaign.currentCampaignId,
      next.id,
      playlistStore.loopTrack,
      playlistStore.loopPlaylist,
    );
  }
}

// PlaylistPlay / PlaylistStop SignalR
realtime.setHandlers({
  onPlaylistPlay: (_cid, track, loopTrack, loopPlaylist) => {
    playlistStore.setPlaying(track, loopTrack, loopPlaylist);
    playPlaylistTrack(track, musicVolume.value, loopTrack, onPlaylistTrackEnded);
  },
  onPlaylistStop: () => {
    playlistStore.setStopped();
    stopPlaylistAudio();
  },
});

// Stage snapshot — tokens + walls + lights en un seul event SignalR
realtime.setHandlers({
  onStageSnapshot: (stageId, payload) => {
    tokenStore.replaceStageTokens(stageId, payload.tokens);
    wallStore.setByStage(stageId, payload.walls);
    lightSourceStore.setByStage(stageId, payload.lights);
    autoSelectPlayerToken(stageId);
    const myToken = payload.tokens.find((t) => t.character?.owner?.id === currentUserId.value);
    if (myToken) {
      const vw = canvasContainerRef.value?.clientWidth ?? window.innerWidth;
      const vh = canvasContainerRef.value?.clientHeight ?? window.innerHeight;
      centerOn(myToken.positionX, myToken.positionY, vw, vh);
    }
  },
});

// Door / window buttons — visible hors mode préparation
// Pour les joueurs : filtrés par vision (midpoint dans le cône du token actif)
const _isDoorVisible = (mx: number, my: number): boolean => {
  if (isMJ.value) return true;
  const half = GRID_SIZE.value / 2;
  const activeWalls = walls.value;
  const visionViewers = viewerTokens.value.filter(
    (t) => t.character?.visionEnabled && (t.character.visionRangeMeters ?? 0) > 0,
  );
  // Si aucun token viewer avec vision configurée → pas de restriction
  if (visionViewers.length === 0) return true;
  for (const viewer of visionViewers) {
    const vx = viewer.positionX + half;
    const vy = viewer.positionY + half;
    const range = (viewer.character?.visionRangeMeters ?? 0) * 50;
    const dist = Math.sqrt((mx - vx) ** 2 + (my - vy) ** 2);
    if (dist <= range && !isVisionOccluded(vx, vy, mx, my, activeWalls)) return true;
  }
  return false;
};

const doorButtonList = computed(() => {
  if (campaignStatus.value === 'Preparation') return [];
  return walls.value
    .filter((w) => w.type === 'door')
    .filter((w) => _isDoorVisible((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
    .map((w) => ({
      id: w.id,
      isDoorOpen: w.isDoorOpen,
      isDoorLocked: w.isDoorLocked,
      sx: pan.x + ((w.x1 + w.x2) / 2) * scale.value,
      sy: pan.y + ((w.y1 + w.y2) / 2) * scale.value,
    }));
});

const windowButtonList = computed(() => {
  if (campaignStatus.value === 'Preparation') return [];
  return walls.value
    .filter((w) => w.type === 'window')
    .filter((w) => _isDoorVisible((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
    .map((w) => ({
      id: w.id,
      isDoorOpen: w.isDoorOpen,
      sx: pan.x + ((w.x1 + w.x2) / 2) * scale.value,
      sy: pan.y + ((w.y1 + w.y2) / 2) * scale.value,
    }));
});

function onDoorClick(wallId: string, isDoorOpen: boolean, isDoorLocked: boolean): void {
  if (!isMJ.value && campaignStatus.value !== 'Active') return;
  if (isDoorLocked && !isMJ.value) return;
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const wall = wallStore.getByStage(stageId).find((w) => w.id === wallId);
  playDoorSound(wall?.soundPreset, !isDoorOpen);
  void wallStore.toggleDoor(stageId, wallId);
}

function onDoorRightClick(wallId: string): void {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  void wallStore.toggleLock(stageId, wallId);
}

function onWindowClick(wallId: string): void {
  if (!isMJ.value && campaignStatus.value !== 'Active') return;
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const wall = wallStore.getByStage(stageId).find((w) => w.id === wallId);
  playDoorSound(wall?.soundPreset, !wall?.isDoorOpen);
  void wallStore.toggleDoor(stageId, wallId);
}

const {
  visiblePins, placingPin, pinViewerOpen, pinEditorOpen, viewingPin, editingPin,
  pendingPinPos, pinDrag, hoveredPinId, hitTestPin, startPinDrag, checkPinProximity,
  onPinClick, onPinEdit, onPinCreated, onPinUpdated,
} = usePinInteraction(
  () => GRID_SIZE.value,
  () => isMJ.value,
  () => currentUserId.value,
  () => visionShapes.value,
  screenToWorld,
  () => map.currentStage?.id,
  setSuppressNextClick,
);

const radiusPins = computed(() => {
  if (!isMJ.value || campaignStatus.value !== 'Preparation') return [];
  return visiblePins.value.filter((p) => p.triggerOnApproach || p.isClickable);
});

const {
  isOwnerOf, hitTestToken, startTokenDrag,
  handleSelect, handleDelete, onDrop,
  moveSelectedTokenBy, flushKeyboardMove,
} = useTokenInteraction(
  () => isMJ.value,
  () => currentUserId.value,
  () => tokens.value,
  () => visibleTokenIds.value,
  () => GRID_SIZE.value,
  snapToGrid,
  clampToStage,
  screenToWorld,
  pixiStageRef,
  checkPinProximity,
  setSuppressNextClick,
  () => walls.value,
  () => campaignStatus.value,
  () => campaign.tokenSnapEnabled,
  (x, y, wCells, hCells) => {
    const g = GRID_SIZE.value;
    const vw = canvasContainerRef.value?.clientWidth ?? window.innerWidth;
    const vh = canvasContainerRef.value?.clientHeight ?? window.innerHeight;
    smoothCenterOn(x + (wCells * g) / 2, y + (hCells * g) / 2, vw, vh);
  },
);

const { onKeyDown, onKeyUp } = useGameKeyboard(
  moveSelectedTokenBy,
  handleDelete,
  flushKeyboardMove,
  () => tokenStore.selected.tokenId,
  () => tokens.value,
  isOwnerOf,
  () => {
    if (giveModeState.value) { cancelGive(); return; }
    if (wallMode.value) { onWallEscape(); return; }
    if (tokenStore.selected.tokenId) handleSmartDeselect();
  },
  () => {
    if (wallMode.value === 'select' && selectedWallId.value) {
      void deleteSelectedWall();
      return true;
    }
    return false;
  },
);

function onSpeakingChanged(userId: string, tokenId: string, speaking: boolean): void {
  const nextUsers = new Set(speakingUserIds.value);
  const nextTokens = new Map(speakingTokenIds.value);
  const nextUserTokenMap = new Map(_speakingUserTokenMap.value);
  if (speaking) {
    nextUsers.add(userId);
    if (tokenId) {
      const color = campaign.currentPlayers.find((p) => p.id === userId)?.color ?? '#4ade80';
      nextTokens.set(tokenId, color);
      nextUserTokenMap.set(userId, tokenId);
    }
  } else {
    nextUsers.delete(userId);
    const tid = nextUserTokenMap.get(userId);
    if (tid) nextTokens.delete(tid);
    nextUserTokenMap.delete(userId);
  }
  speakingUserIds.value = nextUsers;
  speakingTokenIds.value = nextTokens;
  _speakingUserTokenMap.value = nextUserTokenMap;
}

const { micEnabled, availableDevices, selectedDeviceId, toggle: toggleMicDetection, setDevice } = useMicDetection();

function handleToggleMic(): void {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  toggleMicDetection(
    () => void realtime.sendSpeaking(stageId, tokenStore.selected.tokenId ?? ''),
    () => void realtime.sendStoppedSpeaking(stageId),
  );
}

const { setupHandlers } = useGameRealtimeHandlers(pixiStageRef, spawnPing, setRemoteRuler, spawnRemoteStroke, onSpeakingChanged);

// Realtime subscriptions
useRealtimeTokens(() => map.currentStage?.id ?? null, tokenStore);
useRealtimeCampaign(() => campaign.currentCampaignId);
useRealtimeStageUpdates(() => map.currentStage?.id ?? null, map);
useRealtimeCombat(() => campaign.currentCampaignId);
useRealtimeJournal(() => campaign.currentCampaignId, () => isMJ.value);

// Panel state
const activePanel = ref<Panel>(null);
const chatOpen = ref(false);
const panelOpen = computed({
  get: () => activePanel.value !== null,
  set: (v: boolean) => { if (!v) activePanel.value = null; },
});
const chatPanelOpen = computed(() => chatOpen.value);

// ── Chat toast notifications ──────────────────────────────────────────
interface ChatToast {
  id: string
  sender: string
  messageType: number
  content: string
  diceFormula?: string | null
  diceDetails?: string | null
  diceTotal?: number | null
  diceLabel?: string | null
  targetUserId?: string | null
  whisperTargetName?: string | null
}
const chatToasts = ref<ChatToast[]>([])
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()

watch(chatOpen, (val) => {
  if (val && activePanel.value === null) { toastTimers.forEach(clearTimeout); toastTimers.clear(); chatToasts.value = [] }
})

function showChatToast(msg: ChatMessageDto) {
  const sender = msg.author?.name ?? msg.senderPseudo ?? '?'
  const all = (campaign.currentPlayers as unknown as { id: string; pseudo?: string }[]) ?? []
  const whisperTargetName = msg.targetUserId ? (all.find(p => p.id === msg.targetUserId)?.pseudo ?? '?') : null
  const toast: ChatToast = {
    id: msg.id,
    sender,
    messageType: msg.messageType,
    content: msg.content,
    diceFormula: msg.diceFormula ?? null,
    diceDetails: msg.diceDetails ?? null,
    diceTotal: msg.diceTotal ?? null,
    diceLabel: msg.diceLabel ?? null,
    targetUserId: msg.targetUserId ?? null,
    whisperTargetName,
  }
  chatToasts.value = [...chatToasts.value.slice(-2), toast]
  toastTimers.set(msg.id, setTimeout(() => dismissChatToast(msg.id), 6000))
}
function dismissChatToast(id: string) {
  chatToasts.value = chatToasts.value.filter(t => t.id !== id)
  const t = toastTimers.get(id); if (t) { clearTimeout(t); toastTimers.delete(id) }
}
function onChatMessageCreated(campaignId: string, msg: ChatMessageDto) {
  if (campaignId !== campaign.currentCampaignId) return
  if (msg.messageType === 3) {
    playDiceSound()
    // Roller already sees the full result (type 2) — skip the masked notification for them
    if (msg.senderUserId !== session.getUser()?.id) {
      chatStore.addMessage(msg)
      if (!chatOpen.value || activePanel.value !== null) showChatToast(msg)
    }
    return
  }
  chatStore.addMessage(msg)
  if (msg.messageType === 1 || msg.messageType === 2) playDiceSound()
  if (!chatOpen.value || activePanel.value !== null) showChatToast(msg)
}
realtime.setHandlers({ onMessageCreated: onChatMessageCreated })

function openPanel(p: Exclude<Panel, null>) {
  if (p === 'chat') { chatOpen.value = !chatOpen.value; return; }
  activePanel.value = activePanel.value === p ? null : p;
}
function closePanel() { activePanel.value = null; }
const panelTitle = computed(() => {
  switch (activePanel.value) {
    case 'scenes': return t('game.panel.scenes');
    case 'actors': return t('game.panel.actors');
    case 'pins': return t('game.panel.pins');
    case 'journal': return t('game.panel.journal');
    case 'combat': return t('game.panel.combat');
    case 'encounter': return t('game.panel.encounter');
    case 'playlist': return t('game.panel.playlist');
    default: return '';
  }
});

// Radial menu
const radialMenu = ref<{ token: TokenDto | null; position: { x: number; y: number } }>({
  token: null,
  position: { x: 0, y: 0 },
});
async function onAddCondition(tokenId: string, defId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await tokenStore.addConditionToToken(stageId, tokenId, defId);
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

// Wardrobe
const wardrobeState = ref<{ token: TokenDto | null; position: { x: number; y: number } }>({
  token: null,
  position: { x: 0, y: 0 },
});
function onOpenWardrobe(tokenId: string, position: { x: number; y: number }) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const token = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId) ?? null;
  wardrobeState.value = { token, position: { x: position.x + 64, y: position.y - 80 } };
}
function onWardrobeSkinSet() {
  wardrobeState.value.token = null;
}

// Map stage style
const mapStageStyle = computed(() => ({
  ...stageStyle.value,
  cursor:
    wallMode.value === 'select' && isMJ.value
      ? 'default'
      : rulerMode.value || ((placingPin.value || wallMode.value || placingLight.value) && isMJ.value)
        ? 'crosshair'
        : '',
}));

function onWallPointerDown(wx: number, wy: number): void {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const dragInfo = startWallDragSetup(wx, wy);
  if (!dragInfo) return;

  const { wall } = dragInfo;
  const origX1 = wall.x1, origY1 = wall.y1, origX2 = wall.x2, origY2 = wall.y2;
  const startWx = wx, startWy = wy;
  let didDrag = false;
  let finalX1 = origX1, finalY1 = origY1, finalX2 = origX2, finalY2 = origY2;

  const onMove = (me: MouseEvent) => {
    const wp = screenToWorld(me.clientX, me.clientY);
    didDrag = true;

    if (dragInfo.kind === 'endpoint') {
      const sp = snapWallPoint(wp.x, wp.y);
      if (dragInfo.point === 'start') {
        finalX1 = sp.x; finalY1 = sp.y; finalX2 = origX2; finalY2 = origY2;
      } else {
        finalX1 = origX1; finalY1 = origY1; finalX2 = sp.x; finalY2 = sp.y;
      }
    } else {
      const dx = wp.x - startWx;
      const dy = wp.y - startWy;
      finalX1 = origX1 + dx; finalY1 = origY1 + dy;
      finalX2 = origX2 + dx; finalY2 = origY2 + dy;
    }

    // Direct render bypass — no Vue reactivity, no fog/light recalc during drag
    const tempWalls = wallStore.getByStage(stageId).map((w) =>
      w.id === wall.id ? { ...w, x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 } : w,
    );
    pixiStageRef.value?.setWallsDirect(tempWalls, selectedWallId.value);
  };

  const onUp = async () => {
    window.removeEventListener('mousemove', onMove);
    if (!didDrag) return;
    // Sync store once → triggers fog/light recalc one time
    wallStore.updateWallLocal(stageId, wall.id, { x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 });
    await wallStore.updateWall(stageId, wall.id, { x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 });
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', () => { void onUp(); }, { once: true });
}

// Pointer wrappers (orchestrate: ping + pin drag + token drag + pan)
function onPointerDownWrapped(e: MouseEvent) {
  const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);

  // Right-click always pans regardless of active mode
  if (e.button === 2) {
    onPointerDown(e);
    return;
  }

  if (drawingMode.value && e.button === 0) {
    startDrawing(wx, wy);
    return;
  }

  if (rulerMode.value && e.button === 0) {
    rulerStart.value = { x: wx, y: wy };
    return;
  }

  // Select mode: no Ctrl needed — click/drag walls freely
  if (wallMode.value === 'select' && isMJ.value) {
    onWallPointerDown(wx, wy);
    return;
  }

  // Draw modes require Ctrl to place walls. Without Ctrl, normal map interaction.
  if (wallMode.value && isMJ.value && e.ctrlKey) {
    // Always suppress the click event — mousedown owns all wall logic.
    // Without this, the click event re-calls onWallClick after anchor moved to P2,
    // the magnet skips P2's walls (anti-self-snap), and returns raw cursor coords → mini-wall.
    setSuppressNextClick(true);
    void onWallClick(wx, wy); // sets anchor immediately on mousedown

    const startWx = wx, startWy = wy;
    const onDragUp = async (ue: MouseEvent) => {
      const { x, y } = screenToWorld(ue.clientX, ue.clientY);
      if (Math.hypot(x - startWx, y - startWy) >= 10) {
        await onWallClick(x, y); // completes the wall
      }
    };
    window.addEventListener('mouseup', (ue) => { void onDragUp(ue); }, { once: true });
    return;
  }

  if (isMJ.value) {
    const pinHit = hitTestPin(wx, wy);
    if (pinHit) { startPinDrag(pinHit, e, wx, wy); return; }
  }

  const hit = hitTestToken(wx, wy);
  if (hit && isOwnerOf(hit)) { startTokenDrag(hit, e, wx, wy); return; }

  const viewportEl = (e.currentTarget as HTMLElement | null)?.parentElement ?? null;
  if (viewportEl) startPingTimer(e.clientX, e.clientY, viewportEl);
  onPointerDown(e);
}
function onPointerMoveWrapped(e: MouseEvent) {
  updatePing(e.clientX, e.clientY);
  const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);

  if (drawingMode.value && isDrawing.value) {
    continueDrawing(wx, wy);
  }

  if (rulerMode.value && rulerStart.value) {
    rulerEnd.value = { x: wx, y: wy };
    // Throttled broadcast (~25Hz)
    const now = Date.now();
    if (now - _lastRulerSend > 40) {
      _lastRulerSend = now;
      const stageId = map.currentStage?.id;
      if (stageId) {
        const user = session.getUser();
        const senderName = user?.pseudo ?? user?.email ?? 'Anonyme';
        void realtime.sendRuler(stageId, rulerStart.value.x, rulerStart.value.y, rulerEnd.value.x, rulerEnd.value.y, senderName, rulerColor.value);
      }
    }
  }

  // Always update snap/preview on mouse move — Ctrl is only required for clicking/placing
  onWallMouseMove(wx, wy);
  hoveredPinId.value = hitTestPin(wx, wy)?.id ?? null;
  onPointerMove(e);
}
function onPointerUpWrapped(e: MouseEvent) {
  cancelPing();

  if (drawingMode.value) {
    finishDrawing(map.currentStage?.id, currentUserId.value ?? '', rulerColor.value);
  }

  if (rulerMode.value) {
    // Broadcast clear before wiping local state
    const stageId = map.currentStage?.id;
    if (stageId) {
      const user = session.getUser();
      const senderName = user?.pseudo ?? user?.email ?? 'Anonyme';
      void realtime.sendRuler(stageId, null, null, null, null, senderName, rulerColor.value);
    }
    rulerStart.value = null;
    rulerEnd.value = null;
  }

  onPointerUp(e);
}

async function onGiveClick(e: MouseEvent) {
  if (!giveModeState.value) return;
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const hit = hitTestToken(x, y);
  if (hit && hit.character.id !== giveModeState.value.sourceCharacterId) {
    await inventoryStore.giveItem(giveModeState.value.sourceCharacterId, giveModeState.value.itemId, {
      targetCharacterId: hit.character.id,
    });
  }
  cancelGive();
}

// Map click handlers
async function onMapClick(e: MouseEvent) {
  if (suppressNextClick) { suppressNextClick = false; return; }
  const { x, y } = screenToWorld(e.clientX, e.clientY);

  // Select mode: click without Ctrl to select/deselect walls
  if (wallMode.value === 'select' && isMJ.value) {
    await onWallClick(x, y);
    return;
  }
  // Draw modes: handled via suppressNextClick in onPointerDownWrapped (Ctrl+click)

  if (placingLight.value && isMJ.value) {
    editingLight.value = null;
    pendingLightPos.value = { x, y };
    lightEditorOpen.value = true;
    return;
  }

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

  const pinHit = hitTestPin(x, y);
  if (pinHit) { onPinClick(pinHit); return; }

  const hit = hitTestToken(x, y);
  if (hit && isOwnerOf(hit)) { handleSelect(hit.id); }
  else if (!hit) { handleSmartDeselect(); }
}
function onMapDblClick(e: MouseEvent) {
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const hit = hitTestToken(x, y);
  if (hit && isOwnerOf(hit)) {
    handleSelect(hit.id);
    void nextTick(() => { sheetPanelOpen.value = true; });
  }
}
function onMapContextMenu(e: MouseEvent) {
  const { x, y } = screenToWorld(e.clientX, e.clientY);

  if (wallMode.value && isMJ.value) return; // right-click is pan in all wall modes

  const pinHit = hitTestPin(x, y);
  if (pinHit && isMJ.value) { onPinEdit(pinHit); return; }
  const hit = hitTestToken(x, y);
  if (hit && isOwnerOf(hit)) {
    radialMenu.value = { token: hit, position: { x: e.clientX, y: e.clientY } };
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen();
  } else {
    void document.exitFullscreen();
  }
}

// Campaign settings
function openCampaignSettings() {
  dialog.showDialogComponent(CampaignSettingsDialog, () => {}, {
    campaignId: campaign.currentCampaignId,
  });
}

function autoSelectPlayerToken(stageId: string) {
  if (isMJ.value) return;
  const owned = (tokenStore.tokensByStage[stageId] ?? []).find(
    (t) => t.character?.owner?.id === currentUserId.value,
  );
  if (owned) tokenStore.select(stageId, owned.id);
}

function handleSmartDeselect() {
  const stageId = map.currentStage?.id;
  if (!stageId || isMJ.value) { tokenStore.deselect(); return; }
  autoSelectPlayerToken(stageId);
}

// Cancel in-progress wall drawing when Ctrl is released mid-draw
function onCtrlRelease(e: KeyboardEvent) {
  if (e.key !== 'Control' || !wallMode.value || wallMode.value === 'select') return;
  cancelWallDrawing();
  wallSnapTarget.value = null;
}

// Quitter le mode édition murs si on sort de la préparation
watch(
  () => campaignStatus.value,
  (status) => {
    if (status !== 'Preparation' && wallMode.value) onWallEscape();
  },
);

function onStageReady(): void {
  if (stageReadyTimeout) {
    clearTimeout(stageReadyTimeout);
    stageReadyTimeout = null;
  }
  stageLoading.value = false;
}

// Stage switch: reload tokens/walls/lights via snapshot + pins via REST + re-center
// Watch currentStage?.id so it fires on map change AND stage level change atomically
watch(
  () => map.currentStage?.id,
  async (newStageId) => {
    stageLoading.value = true;
    if (stageReadyTimeout) clearTimeout(stageReadyTimeout);
    stageReadyTimeout = setTimeout(() => {
      stageLoading.value = false;
      stageReadyTimeout = null;
    }, 8000);
    if (newStageId) {
      void realtime.requestStageSnapshot(newStageId);
      await pinStore.fetchByStage(newStageId);
    }
    const vw = canvasContainerRef.value?.clientWidth ?? window.innerWidth;
    const vh = canvasContainerRef.value?.clientHeight ?? window.innerHeight;
    fitView(vw, vh);
  },
);

onMounted(async () => {
  const id = (route.params.id as string) || 'campaign-1';
  await game.init(id);
  const initialStage = map.currentStage;
  if (initialStage) {
    playAmbientStage(initialStage);
    playWeather(
      (initialStage.weatherType ?? 'none') as WeatherType,
      initialStage.weatherSoundEnabled ?? true,
      initialStage.weatherSoundVolume ?? 0.5,
      localWeatherVolume.value,
    );
  }
  if (campaign.currentCampaignId) {
    await campaign.fetchMyRole(campaign.currentCampaignId);
    await combatStore.fetchActive(campaign.currentCampaignId);
    await encounterStore.fetchByCampaign(campaign.currentCampaignId);
  }
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();

  if (!isMJ.value) {
    // Priorité : scène du token du joueur en DB (source de vérité)
    let targetStageId: string | null = null;
    try {
      const { data } = await api.get(`token/campaign/${id}/my-stage`);
      targetStageId = data?.stageId ?? null;
    } catch {
      // Fallback localStorage si le backend est inaccessible
      targetStageId = localStorage.getItem(`noctaris:player-stage:${id}`);
    }
    if (targetStageId && targetStageId !== map.currentStage?.id) {
      for (const m of map.maps) {
        const stage = m.stages?.find((s) => s.id === targetStageId);
        if (stage) {
          map.$patch({
            currentMapId: m.id,
            currentStageLevel: stage.level ?? 0,
            activatedStageId: stage.id,
          });
          break;
        }
      }
    }
  }
  watch(
    () => map.currentStage?.id,
    (stageId) => {
      if (stageId) localStorage.setItem(`noctaris:player-stage:${id}`, stageId);
    },
  );

  setupHandlers();
  try {
    await realtime.start();
  } catch (e) {
    console.warn('[Realtime] start failed', e);
  }
  const stageId = map.currentStage?.id;
  if (stageId) {
    void realtime.requestStageSnapshot(stageId);
    await pinStore.fetchByStage(stageId);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('keyup', onCtrlRelease);
});

onBeforeUnmount(() => {
  if (stageReadyTimeout) clearTimeout(stageReadyTimeout);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('keyup', onCtrlRelease);
  campaign.clearConnectedUsers();
  combatStore.reset();
  encounterStore.reset();
  stopAmbientAudio();
  stopPlaylistAudio();
  stopWeatherAudio();
  playlistStore.clear();
});
</script>

<style scoped lang="scss">
.status-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
  pointer-events: all;

  &--pause {
    background: transparent;
  }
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

// ── Combat overlays ──────────────────────────────────────────────────
.combat-overlay {
  position: absolute;
  pointer-events: none;
  border-radius: 4px;
  box-sizing: border-box;
  z-index: 80;

  &--active {
    border: 2px solid rgba(201, 162, 39, 0.9);
    box-shadow: 0 0 12px rgba(201, 162, 39, 0.5), inset 0 0 8px rgba(201, 162, 39, 0.08);
    animation: combat-active-pulse 1.6s ease-in-out infinite;
  }

  &--target {
    border: 2px dashed rgba(239, 68, 68, 0.9);
    box-shadow: 0 0 10px rgba(239, 68, 68, 0.4);
    animation: combat-target-spin 3s linear infinite;
  }
}

.combat-crown {
  position: absolute;
  top: -18px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 16px;
  color: #f0c040;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.8));
}

@keyframes combat-active-pulse {
  0%, 100% { box-shadow: 0 0 12px rgba(201, 162, 39, 0.5), inset 0 0 8px rgba(201, 162, 39, 0.08); }
  50%       { box-shadow: 0 0 22px rgba(201, 162, 39, 0.8), inset 0 0 14px rgba(201, 162, 39, 0.15); }
}

@keyframes combat-target-spin {
  from { border-dash-offset: 0; }
  to   { border-dash-offset: -40px; }
}

.spawn-point-marker {
  position: absolute;
  transform: translate(-50%, -100%);
  cursor: grab;
  z-index: 500;
  pointer-events: all;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.6));
  transition: transform 80ms;

  &.dragging {
    cursor: grabbing;
    filter: drop-shadow(0 4px 8px rgba(255, 220, 0, 0.5));
  }
}

.pin-radius {
  position: absolute;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;

  &.pin-radius--approach {
    background: rgba(255, 160, 0, 0.09);
    border: 1.5px solid rgba(255, 160, 0, 0.7);
  }

  &.pin-radius--click {
    background: rgba(100, 181, 246, 0.09);
    border: 1.5px solid rgba(100, 181, 246, 0.7);
  }
}

.light-marker {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 25;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  border: 1.5px solid var(--light-color, #ffc864);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--light-color, #ffc864);
  transition: background 0.15s, transform 0.15s;

  &:hover {
    background: rgba(0, 0, 0, 0.75);
    transform: translate(-50%, -50%) scale(1.15);
  }

  &.light-marker--inactive {
    opacity: 0.4;
    filter: grayscale(0.6);
  }

  &.light-marker--editing {
    border-style: dashed;
  }

  &.light-marker--dragging {
    cursor: grabbing;
    transform: translate(-50%, -50%) scale(1.2);
    z-index: 9999;
  }
}

.door-btn {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 20;
  cursor: pointer;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  border: 1.5px solid rgba(255, 200, 50, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, border-color 0.15s;

  &:hover {
    background: rgba(0, 0, 0, 0.75);
    border-color: rgba(255, 220, 80, 0.9);
  }

  &.door-btn--locked {
    border-color: rgba(220, 50, 50, 0.7);
    &:hover { border-color: rgba(255, 80, 80, 0.9); }
  }

  &.door-btn--window {
    border-color: rgba(96, 165, 250, 0.55);
    &:hover { border-color: rgba(147, 197, 253, 0.90); }
    &.door-btn--open { border-color: rgba(96, 165, 250, 0.25); }
  }

  .door-lock-badge {
    position: absolute;
    bottom: 0;
    right: 0;
  }

  &.door-btn--prep {
    opacity: 0.55;
    cursor: crosshair;
    border-style: dashed;
    &:hover { opacity: 0.85; }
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
    text-shadow: 0 0 4px rgba(0, 0, 0, 0.8);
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

// ── Drawing tool ──────────────────────────────────────────────────────
.cursor-draw,
.cursor-draw * {
  cursor: crosshair !important;
}
.drawing-stroke {
  animation: drawing-fade 5s ease-in forwards;
}
@keyframes drawing-fade {
  0%, 60% { opacity: 0.85; }
  100%     { opacity: 0; }
}

// ── Floating chat panel ───────────────────────────────────────────────
.floating-chat {
  position: fixed;
  top: 50px;
  right: 0;
  width: 380px;
  height: calc(100vh - 50px);
  z-index: 200;
  display: flex;
  flex-direction: column;
  background: rgba(15, 23, 42, 0.25);
  backdrop-filter: blur(16px);
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

.floating-chat__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: rgba(15, 23, 42, 0.2);
  flex-shrink: 0;
}

.floating-chat .q-btn {
  color: white !important;
}

/* ── Custom dice popup ──────────────────────────────────── */
.custom-dice-popup {
  min-width: 260px;
  background: rgba(20, 17, 56, 0.96);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 14px;
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  overflow: hidden;
  color: #EEF2FF;
}

.cdp-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
}

.cdp-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px 8px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
}

.cdp-header-icon {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: rgba(99, 102, 241, 0.18);
  border: 1px solid rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.cdp-title {
  font-family: 'Gloock', serif;
  font-size: 13px;
  color: #EEF2FF;
}

.cdp-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cdp-inputs-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cdp-sep {
  font-size: 14px;
  font-weight: 700;
  color: rgba(165, 180, 252, 0.55);
  flex-shrink: 0;
}

.cdp-input {
  width: 64px !important;

  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 7px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 7px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 7px;
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.50); font-family: 'Inter', sans-serif; font-size: 11px; }
  :deep(.q-field__native) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 13px; }
}

.cdp-formula {
  font-size: 12px;
  font-weight: 600;
  color: #A78BFA;
  font-family: 'Inter', sans-serif;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(99, 102, 241, 0.15);
  border-radius: 6px;
  padding: 4px 10px;
  text-align: center;
  letter-spacing: 0.04em;
}

.cdp-toggle-row {
  display: flex;
  align-items: center;
}

.cdp-toggle-label {
  font-size: 12px !important;
  color: rgba(165, 180, 252, 0.55) !important;
  font-family: 'Inter', sans-serif;

  :deep(.q-toggle__label) { font-size: 12px; color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
}

.cdp-roll-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  font-family: 'Inter', sans-serif;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.40);
  transition: box-shadow 150ms, transform 150ms;

  &:hover:not(:disabled) {
    box-shadow: 0 6px 16px rgba(99, 102, 241, 0.55);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.40;
    cursor: not-allowed;
    transform: none;
  }

  &--secret {
    background: linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%);
    box-shadow: 0 4px 12px rgba(124, 58, 237, 0.40);
    &:hover:not(:disabled) { box-shadow: 0 6px 16px rgba(124, 58, 237, 0.55); }
  }
}

.chat-slide-enter-active,
.chat-slide-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}
.chat-slide-enter-from,
.chat-slide-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>
