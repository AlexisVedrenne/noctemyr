<template>
  <div class="sg-dock-wrap">
    <nav class="sg-dock sg-surface" :aria-label="t('game.toolDock.label')">
      <!-- GM: play or prepare (prepare shows the building tools) -->
      <div v-if="isMJ" class="sg-mode" role="group" :aria-label="t('game.toolDock.modeLabel')">
        <button
          v-for="m in MODES"
          :key="m.value"
          type="button"
          class="sg-btn sg-mode-btn"
          :aria-pressed="prepMode === m.prep"
          :aria-label="t(m.label)"
          @click="emit('setPrepMode', m.prep)"
        >
          <q-icon :name="m.icon" size="20px" />
          <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t(m.label) }} — {{ t(m.hint) }}</q-tooltip>
        </button>
      </div>

      <!-- Play tools: always there -->
      <button type="button" class="sg-btn" :aria-pressed="handActive" :aria-label="t('game.toolDock.handName')" @click="closeFlyout(); emit('selectHand')">
        <q-icon name="mdi-cursor-default-outline" size="20px" />
        <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.tooltipHand') }}</q-tooltip>
      </button>
      <button type="button" class="sg-btn" :aria-pressed="!!rulerMode" :aria-label="t('game.toolDock.rulerName')" @click="emit('toggleRuler')">
        <q-icon name="mdi-ruler" size="20px" />
        <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.tooltipRuler') }}</q-tooltip>
      </button>
      <button type="button" class="sg-btn" :aria-pressed="!!drawingMode" :aria-label="t('game.toolDock.drawName')" @click="emit('toggleDrawing')">
        <q-icon name="mdi-draw" size="20px" />
        <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.tooltipDraw') }}</q-tooltip>
      </button>

      <!-- Building tools: GM in "prepare" -->
      <template v-if="isMJ && prepMode">
        <span class="sg-dock-sep" aria-hidden="true" />
        <button
          type="button"
          class="sg-btn"
          :aria-pressed="flyout === 'walls' || (!!wallMode && wallMode !== 'select')"
          :aria-expanded="flyout === 'walls'"
          :aria-label="t('game.toolDock.tooltipWalls')"
          @click="toggleFlyout('walls')"
        >
          <q-icon name="mdi-wall" size="20px" />
          <q-tooltip v-if="flyout !== 'walls'" class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.tooltipWalls') }}</q-tooltip>
        </button>
        <button
          type="button"
          class="sg-btn"
          :aria-pressed="flyout === 'lights' || !!placingLight"
          :aria-expanded="flyout === 'lights'"
          :aria-label="t('game.toolDock.tooltipLights')"
          @click="toggleFlyout('lights')"
        >
          <q-icon name="mdi-lightbulb-on-outline" size="20px" />
          <q-tooltip v-if="flyout !== 'lights'" class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.tooltipLights') }}</q-tooltip>
        </button>
        <button type="button" class="sg-btn" :aria-pressed="addingPortal" :aria-label="addingPortal ? t('game.toolDock.portalCancel') : t('game.toolDock.portal')" @click="closeFlyout(); emit('togglePortal')">
          <q-icon name="mdi-stairs" size="20px" />
          <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ addingPortal ? t('game.toolDock.portalCancel') : t('game.toolDock.portalHint') }}</q-tooltip>
        </button>
        <button type="button" class="sg-btn" :aria-pressed="!!placingPin" :aria-label="t('game.toolDock.pinPlace')" @click="closeFlyout(); emit('startPlacingPin')">
          <q-icon name="mdi-map-marker-plus-outline" size="20px" />
          <q-tooltip class="sg-pop" anchor="center right" self="center left" :offset="[10, 0]">{{ t('game.toolDock.pinPlace') }}</q-tooltip>
        </button>
      </template>
    </nav>

    <!-- Walls: kinds, snapping, door / window sound -->
    <section v-if="flyout === 'walls' && isMJ && prepMode" class="sg-flyout sg-surface sg-surface--gold" :aria-label="t('game.toolDock.tooltipWalls')">
      <h3 class="sg-fly-title"><q-icon name="mdi-wall" size="18px" />{{ t('game.toolDock.tooltipWalls') }}</h3>
      <button
        v-for="k in WALL_KINDS"
        :key="k.mode"
        type="button"
        class="sg-opt"
        :aria-pressed="wallMode === k.mode"
        @click="emit('setWallMode', k.mode)"
      >
        <span class="sg-swatch" :style="{ '--c': k.color }" aria-hidden="true" />
        <span>{{ t(k.label) }}</span>
      </button>
      <button type="button" class="sg-opt" :aria-pressed="wallMode === 'select'" @click="emit('setWallMode', 'select')">
        <q-icon name="mdi-cursor-default-click-outline" size="16px" />
        <span>{{ t('game.toolDock.wallSelect') }}</span>
      </button>
      <p class="sg-fly-hint">{{ wallMode === 'select' ? t('game.toolDock.selectHint') : t('game.toolDock.drawHint') }}</p>

      <button type="button" class="sg-switch-row" role="switch" :aria-checked="!!wallSnapEnabled" @click="emit('toggleWallSnap')">
        <span>{{ t('game.toolDock.wallSnap') }}</span>
        <span class="sg-switch" :class="{ 'sg-switch--on': wallSnapEnabled }" aria-hidden="true" />
      </button>

      <template v-if="wallMode === 'select' && selectedWall && (selectedWall.type === 'door' || selectedWall.type === 'window')">
        <p class="sg-fly-kicker">{{ selectedWall.type === 'door' ? t('game.toolDock.soundDoor') : t('game.toolDock.soundWindow') }}</p>
        <div class="sg-sounds">
          <button
            v-for="preset in SOUND_PRESETS"
            :key="String(preset.value)"
            type="button"
            class="sg-sound"
            :aria-pressed="(selectedWall.soundPreset ?? null) === preset.value"
            @click="emit('updateWallSound', selectedWall.id, preset.value)"
          >
            {{ preset.label }}
          </button>
        </div>
      </template>
    </section>

    <!-- Lights: place one, show / hide their markers -->
    <section v-if="flyout === 'lights' && isMJ && prepMode" class="sg-flyout sg-surface sg-surface--gold" :aria-label="t('game.toolDock.tooltipLights')">
      <h3 class="sg-fly-title"><q-icon name="mdi-lightbulb-on-outline" size="18px" />{{ t('game.toolDock.tooltipLights') }}</h3>
      <button type="button" class="sg-opt" :aria-pressed="!!placingLight" @click="emit('toggleLightPlacement')">
        <q-icon name="mdi-plus-circle-outline" size="16px" />
        <span>{{ placingLight ? t('game.toolDock.lightCancel') : t('game.toolDock.lightPlace') }}</span>
      </button>
      <button type="button" class="sg-switch-row" role="switch" :aria-checked="!!showLightIcons" @click="emit('toggleLightIcons')">
        <span>{{ t('game.toolDock.lightShowIcons') }}</span>
        <span class="sg-switch" :class="{ 'sg-switch--on': showLightIcons }" aria-hidden="true" />
      </button>
      <p class="sg-fly-hint">{{ t('game.toolDock.lightHint') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { WallEditorMode, WallDto } from 'src/interfaces/api/map/wallDto';

const { t } = useI18n();

/** Left column of the game HUD: tools in fixed places, building tools in "prepare" (GM). */
const props = defineProps<{
  isMJ: boolean;
  /** GM's own mode: building tools shown, portals / pins / spawn point editable. */
  prepMode: boolean;
  addingPortal: boolean;
  placingPin?: boolean;
  wallMode?: WallEditorMode | null;
  wallSnapEnabled?: boolean;
  placingLight?: boolean;
  showLightIcons?: boolean;
  rulerMode?: boolean;
  drawingMode?: boolean;
  selectedWall?: WallDto | null;
}>();

const emit = defineEmits<{
  setPrepMode: [prep: boolean];
  togglePortal: [];
  startPlacingPin: [];
  setWallMode: [type: WallEditorMode];
  toggleWallSnap: [];
  toggleLightPlacement: [];
  toggleLightIcons: [];
  toggleRuler: [];
  toggleDrawing: [];
  selectHand: [];
  updateWallSound: [wallId: string, preset: string | null];
}>();

const MODES = [
  { value: 'play', prep: false, icon: 'mdi-sword-cross', label: 'game.toolDock.modePlay', hint: 'game.toolDock.modePlayHint' },
  { value: 'prep', prep: true, icon: 'mdi-hammer-wrench', label: 'game.toolDock.modePrep', hint: 'game.toolDock.modePrepHint' },
] as const;

const WALL_KINDS = [
  { mode: 'solid' as const, label: 'game.toolDock.wallSolid', color: '#FDC800' },
  { mode: 'invisible' as const, label: 'game.toolDock.wallInvisible', color: '#93B8F5' },
  { mode: 'door' as const, label: 'game.toolDock.wallDoor', color: '#F472B6' },
  { mode: 'window' as const, label: 'game.toolDock.wallWindow', color: '#2DD4BF' },
];

const SOUND_PRESETS = computed(() => [
  { value: null, label: t('game.toolDock.sound.none') },
  { value: 'wood', label: t('game.toolDock.sound.wood') },
  { value: 'metal', label: t('game.toolDock.sound.metal') },
  { value: 'stone', label: t('game.toolDock.sound.stone') },
  { value: 'magic', label: t('game.toolDock.sound.magic') },
  { value: 'cell', label: t('game.toolDock.sound.cell') },
]);

const flyout = ref<'walls' | 'lights' | null>(null);
const handActive = computed(() => !props.rulerMode && !props.drawingMode && !props.wallMode && !props.placingLight && !props.addingPortal);

function toggleFlyout(name: 'walls' | 'lights') {
  flyout.value = flyout.value === name ? null : name;
}
function closeFlyout() { flyout.value = null; }

// Leaving "prepare" closes the building tool windows.
watch(() => props.prepMode, (on) => { if (!on) flyout.value = null; });
</script>

<style scoped>
.sg-dock-wrap { position: relative; display: flex; align-items: flex-start; gap: 8px; }
.sg-dock {
  width: 52px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.sg-mode {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding-bottom: 6px;
  margin-bottom: 2px;
  border-bottom: 1px solid var(--line-soft);
}
/* The mode buttons are not tools: the chosen mode is marked by a gold edge, not filled. */
.sg-mode .sg-mode-btn[aria-pressed='true'] { background: var(--night-2); color: var(--gold); box-shadow: inset 2px 0 0 var(--gold); }
.sg-dock-sep { width: 24px; height: 1px; margin: 4px 0; background: var(--line-soft); }

.sg-flyout {
  width: 248px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
}
.sg-fly-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 6px;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.15rem;
  color: var(--ink);
}
.sg-fly-title .q-icon { color: var(--gold); }
.sg-opt {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sg-opt:hover { background: var(--night-2); color: var(--ink); }
.sg-opt:focus-visible, .sg-switch-row:focus-visible, .sg-sound:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.sg-opt[aria-pressed='true'] { border-color: var(--gold); background: rgba(253, 200, 0, 0.08); color: var(--ink); }
.sg-swatch { width: 18px; height: 4px; border-radius: 2px; background: var(--c); flex-shrink: 0; }
.sg-fly-hint { margin: 4px 2px 0; font-size: 0.6875rem; line-height: 1.45; color: var(--ink-muted); }
.sg-fly-kicker { margin: 10px 2px 4px; font-size: 0.6875rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-muted); }
.sg-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
  padding: 10px 4px 2px;
  border: 0;
  border-top: 1px solid var(--line-soft);
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sg-switch { width: 34px; height: 18px; border-radius: 9px; background: rgba(255, 255, 255, 0.15); position: relative; flex-shrink: 0; transition: background 0.15s; }
.sg-switch::after { content: ''; position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--ink-muted); transition: transform 0.15s, background 0.15s; }
.sg-switch--on { background: var(--gold); }
.sg-switch--on::after { transform: translateX(16px); background: #111827; }
.sg-sounds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.sg-sound {
  height: 32px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}
.sg-sound:hover { color: var(--ink); border-color: rgba(253, 200, 0, 0.45); }
.sg-sound[aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: #111827; }
html.reduce-motion .sg-switch, html.reduce-motion .sg-switch::after { transition: none; }
</style>
