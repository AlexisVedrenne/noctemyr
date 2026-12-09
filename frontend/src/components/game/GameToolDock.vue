<template>
  <div class="tool-dock">
    <button
      class="tool-btn"
      :class="{ 'tool-btn--active': handActive }"
      type="button"
      :aria-label="t('game.toolDock.handName')"
      :aria-pressed="handActive"
      @click="emit('selectHand')"
    >
      <q-icon name="mdi-hand-back-left-outline" size="17px" />
      <q-tooltip anchor="center right" self="center left" :delay="300">{{ $t('game.toolDock.tooltipHand') }}</q-tooltip>
    </button>
    <button
      class="tool-btn"
      :class="{ 'tool-btn--active': rulerMode }"
      type="button"
      :aria-label="t('game.toolDock.rulerName')"
      :aria-pressed="!!rulerMode"
      @click="emit('toggleRuler')"
    >
      <q-icon name="mdi-ruler" size="17px" />
      <q-tooltip anchor="center right" self="center left" :delay="300">{{ $t('game.toolDock.tooltipRuler') }}</q-tooltip>
    </button>
    <button
      class="tool-btn"
      :class="{ 'tool-btn--active': drawingMode }"
      type="button"
      :aria-label="t('game.toolDock.drawName')"
      :aria-pressed="!!drawingMode"
      @click="emit('toggleDrawing')"
    >
      <q-icon name="mdi-brush-outline" size="17px" />
      <q-tooltip anchor="center right" self="center left" :delay="300">{{ $t('game.toolDock.tooltipDraw') }}</q-tooltip>
    </button>

    <div class="col-sep" />

    <!-- Murs (MJ + préparation) -->
    <div v-if="isMJ && isPreparation" class="tool-row">
      <button
        class="tool-btn"
        :class="{ 'tool-btn--active': expandedTool === 'walls' }"
        type="button"
        :aria-label="t('game.toolDock.tooltipWalls')"
        :aria-expanded="expandedTool === 'walls'"
        @click="toggleTool('walls')"
      >
        <q-icon name="mdi-home-city-outline" size="17px" />
        <q-tooltip v-if="expandedTool !== 'walls'" anchor="center right" self="center left" :delay="300">{{ $t('game.toolDock.tooltipWalls') }}</q-tooltip>
      </button>

      <Transition name="subtool">
        <div v-if="expandedTool === 'walls'" class="subtool-panel">

          <p class="subtool-heading">{{ $t('game.toolDock.headingTools') }}</p>

          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': wallMode === 'select' }"
            type="button"
            @click="emit('setWallMode', 'select')"
          >
            <q-icon name="mdi-cursor-default" size="15px" />
            <span>{{ $t('game.toolDock.wallSelect') }}</span>
          </button>

          <div class="subtool-sep" />

          <p class="subtool-hint">{{ $t('game.toolDock.selectHint') }}</p>
          <div class="subtool-sep" />
          <p class="subtool-heading">{{ $t('game.toolDock.headingDraw') }}</p>
          <p class="subtool-hint">{{ $t('game.toolDock.drawHint') }}</p>

          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': wallMode === 'solid' }"
            type="button"
            @click="emit('setWallMode', 'solid')"
          >
            <q-icon name="mdi-wall" size="15px" class="icon--red" />
            <span>{{ $t('game.toolDock.wallSolid') }}</span>
          </button>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': wallMode === 'invisible' }"
            type="button"
            @click="emit('setWallMode', 'invisible')"
          >
            <q-icon name="mdi-square-outline" size="15px" class="icon--grey" />
            <span>{{ $t('game.toolDock.wallInvisible') }}</span>
          </button>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': wallMode === 'door' }"
            type="button"
            @click="emit('setWallMode', 'door')"
          >
            <q-icon name="mdi-door" size="15px" class="icon--amber" />
            <span>{{ $t('game.toolDock.wallDoor') }}</span>
          </button>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': wallMode === 'window' }"
            type="button"
            @click="emit('setWallMode', 'window')"
          >
            <q-icon name="mdi-window-closed-variant" size="15px" class="icon--blue" />
            <span>{{ $t('game.toolDock.wallWindow') }}</span>
          </button>

          <div class="subtool-sep" />

          <p class="subtool-heading">{{ $t('game.toolDock.headingOptions') }}</p>

          <button
            class="subtool-item subtool-item--toggle"
            :class="{ 'subtool-item--active': wallSnapEnabled }"
            type="button"
            @click="emit('toggleWallSnap')"
          >
            <q-icon name="mdi-magnet" size="15px" class="icon--purple" />
            <span>{{ $t('game.toolDock.wallSnap') }}</span>
            <q-icon
              :name="wallSnapEnabled ? 'mdi-check-circle' : 'mdi-circle-outline'"
              size="12px"
              class="subtool-toggle-indicator"
            />
          </button>

          <div class="subtool-sep" />

          <p class="subtool-heading">{{ $t('game.toolDock.headingPortals') }}</p>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': addingPortal }"
            type="button"
            @click="emit('togglePortal')"
          >
            <q-icon name="mdi-transit-connection-variant" size="15px" class="icon--teal" />
            <span>{{ addingPortal ? $t('game.toolDock.portalCancel') : $t('game.toolDock.portal') }}</span>
          </button>

          <template v-if="wallMode === 'select' && selectedWall && (selectedWall.type === 'door' || selectedWall.type === 'window')">
            <div class="subtool-sep" />
            <p class="subtool-heading">{{ selectedWall.type === 'door' ? $t('game.toolDock.soundDoor') : $t('game.toolDock.soundWindow') }}</p>
            <div class="subtool-sound-row" v-for="preset in SOUND_PRESETS" :key="String(preset.value)">
              <button
                class="subtool-item"
                :class="{ 'subtool-item--active': (selectedWall.soundPreset ?? null) === preset.value }"
                type="button"
                @click="emit('updateWallSound', selectedWall.id, preset.value)"
              >
                <q-icon
                  :name="preset.value ? 'mdi-volume-high' : 'mdi-volume-off'"
                  size="15px"
                  :class="preset.value ? 'icon--teal' : 'icon--grey'"
                />
                <span>{{ preset.label }}</span>
              </button>
            </div>
          </template>
        </div>
      </Transition>
    </div>

    <!-- Lumières (MJ) -->
    <div v-if="isMJ && isPreparation" class="col-sep" />
    <div v-if="isMJ" class="tool-row">
      <button
        class="tool-btn"
        :class="{ 'tool-btn--active': expandedTool === 'lights' || placingLight }"
        type="button"
        :aria-label="t('game.toolDock.tooltipLights')"
        :aria-expanded="expandedTool === 'lights'"
        @click="toggleTool('lights')"
      >
        <q-icon name="mdi-lamp-outline" size="17px" />
        <q-tooltip anchor="center right" self="center left" :delay="300">{{ $t('game.toolDock.tooltipLights') }}</q-tooltip>
      </button>

      <Transition name="subtool">
        <div v-if="expandedTool === 'lights'" class="subtool-panel">
          <p class="subtool-heading">{{ $t('game.toolDock.headingLights') }}</p>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': placingLight }"
            type="button"
            @click="emit('toggleLightPlacement')"
          >
            <q-icon name="mdi-lightbulb-on-outline" size="15px" class="icon--amber" />
            <span>{{ placingLight ? $t('game.toolDock.lightCancel') : $t('game.toolDock.lightPlace') }}</span>
          </button>
          <button
            class="subtool-item"
            :class="{ 'subtool-item--active': !showLightIcons }"
            type="button"
            @click="emit('toggleLightIcons')"
          >
            <q-icon :name="showLightIcons ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="15px" class="icon--amber" />
            <span>{{ showLightIcons ? $t('game.toolDock.lightHideIcons') : $t('game.toolDock.lightShowIcons') }}</span>
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { WallEditorMode, WallDto } from 'src/interfaces/api/map/wallDto';

const { t } = useI18n();

const props = defineProps<{
  isMJ: boolean;
  isPreparation: boolean;
  addingPortal: boolean;
  wallMode?: WallEditorMode | null;
  wallSnapEnabled?: boolean;
  placingLight?: boolean;
  showLightIcons?: boolean;
  rulerMode?: boolean;
  drawingMode?: boolean;
  selectedWall?: WallDto | null;
}>();

const emit = defineEmits<{
  togglePortal: [];
  setWallMode: [type: WallEditorMode];
  toggleWallSnap: [];
  toggleLightPlacement: [];
  toggleLightIcons: [];
  toggleRuler: [];
  toggleDrawing: [];
  selectHand: [];
  updateWallSound: [wallId: string, preset: string | null];
}>();

const SOUND_PRESETS = computed(() => [
  { value: null, label: t('game.toolDock.sound.none') },
  { value: 'wood', label: t('game.toolDock.sound.wood') },
  { value: 'metal', label: t('game.toolDock.sound.metal') },
  { value: 'stone', label: t('game.toolDock.sound.stone') },
  { value: 'magic', label: t('game.toolDock.sound.magic') },
  { value: 'cell', label: t('game.toolDock.sound.cell') },
]);

const expandedTool = ref<'walls' | 'lights' | null>(null);
const handActive = computed(() => !props.rulerMode && !props.drawingMode && !props.wallMode && !props.placingLight);

function toggleTool(tool: 'walls' | 'lights') {
  expandedTool.value = expandedTool.value === tool ? null : tool;
}
</script>

<style scoped lang="scss">
$btn-size: 34px;
$btn-radius: 9px;
$btn-bg: rgba(255, 255, 255, 0.07);
$btn-bg-hover: rgba(255, 255, 255, 0.13);
$btn-color: rgba(165, 180, 252, 0.55);
$btn-color-hover: rgba(238, 242, 255, 0.90);

.tool-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px;
  background: rgba(13, 12, 30, 0.90);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: 14px;
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(255, 255, 255, 0.04);
  width: fit-content;
}

.col-sep {
  width: $btn-size;
  height: 1px;
  background: rgba(167, 139, 250, 0.16);
  margin: 3px 0;
}

.tool-btn {
  width: $btn-size;
  height: $btn-size;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: $btn-radius;
  background: $btn-bg;
  color: $btn-color;
  cursor: pointer;
  transition: background 150ms, color 150ms;

  &:hover { background: $btn-bg-hover; color: $btn-color-hover; }
  &--active {
    background: rgba(99, 102, 241, 0.28) !important;
    color: #818CF8 !important;
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.35);
  }
}

// Expandable tool row — contains trigger button + floating sub-panel
.tool-row {
  position: relative;
  width: $btn-size;
  height: $btn-size;
  flex-shrink: 0;
}

// Sub-tool panel — floats to the right of the dock
.subtool-panel {
  position: absolute;
  left: calc(100% + 8px);
  top: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px;
  background: rgba(13, 12, 30, 0.95);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(99, 102, 241, 0.22);
  border-radius: 12px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.60),
    0 0 0 1px rgba(255, 255, 255, 0.03);
  min-width: 162px;
  white-space: nowrap;
}

.subtool-heading {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.75);
  margin: 2px 6px 4px;
}

/* How to use the tools just above / below (Ctrl to draw, Delete...) */
.subtool-hint {
  max-width: 190px;
  margin: 0 6px 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  line-height: 1.35;
  color: #A5B4FC;
  white-space: normal;
}

.subtool-sep {
  height: 1px;
  background: rgba(167, 139, 250, 0.12);
  margin: 3px 4px;
}

.subtool-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(165, 180, 252, 0.60);
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: background 130ms, color 130ms;

  &:hover {
    background: rgba(99, 102, 241, 0.12);
    color: rgba(238, 242, 255, 0.90);
  }

  &--active {
    background: rgba(99, 102, 241, 0.20) !important;
    color: #A78BFA !important;
  }

  &--toggle {
    justify-content: flex-start;
  }
}

.subtool-toggle-indicator {
  margin-left: auto;
  opacity: 0.45;
  color: rgba(165, 180, 252, 0.60);

  .subtool-item--active & {
    opacity: 1;
    color: #A78BFA;
  }
}

// Icon color helpers
.icon--red    { color: #F87171; }
.icon--grey   { color: #9CA3AF; }
.icon--amber  { color: #FBBF24; }
.icon--blue   { color: #60A5FA; }
.icon--teal   { color: #34D399; }
.icon--purple { color: #A78BFA; }

// Slide-in from left
.subtool-enter-active,
.subtool-leave-active {
  transition: opacity 140ms ease, transform 140ms ease;
}
.subtool-enter-from,
.subtool-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}
</style>
