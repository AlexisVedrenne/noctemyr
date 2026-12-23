<template>
  <header class="sg-topbar">
    <!-- Identity: back, emblem, campaign, session status -->
    <div class="tb-side">
      <button type="button" class="sg-btn sg-btn--sm" :aria-label="$t('game.toolbar.back')" @click="emit('back')">
        <q-icon name="mdi-arrow-left" size="20px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ $t('game.toolbar.back') }}</q-tooltip>
      </button>
      <svg class="tb-emblem" viewBox="0 0 132 132" aria-hidden="true">
        <circle cx="66" cy="66" r="60" fill="none" stroke="currentColor" stroke-width="6" />
        <path d="M78 28a38 38 0 1 0 24 66A31 31 0 0 1 78 28z" fill="currentColor" />
      </svg>
      <span class="tb-camp">{{ campaignName }}</span>

      <template v-if="ready">
        <button
          v-if="isMJ"
          type="button"
          class="tb-status"
          :aria-label="$t('game.toolbar.status', { status: statusLabel })"
        >
          <span class="sg-chip" :class="`sg-chip--${status}`"><span class="dot" />{{ statusLabel }}</span>
          <q-icon name="mdi-chevron-down" size="16px" class="tb-muted" />
          <q-menu class="sg-pop" anchor="bottom left" self="top left" :offset="[0, 6]" transition-show="jump-down" transition-hide="jump-up" :transition-duration="150">
            <q-list dense style="min-width: 200px">
              <q-item
                v-for="s in STATUSES"
                :key="s.value"
                v-close-popup
                clickable
                :class="{ 'sg-current': status === s.value }"
                @click="emit('changeStatus', s.value)"
              >
                <q-item-section avatar><q-icon :name="s.icon" size="18px" /></q-item-section>
                <q-item-section>{{ $t(s.label) }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </button>
        <span v-else class="sg-chip" :class="`sg-chip--${status}`"><span class="dot" />{{ statusLabel }}</span>

        <div v-if="isMJ" ref="modeRef" class="tb-mode" role="group" :aria-label="$t('game.toolDock.modeLabel')">
          <!-- Plate under the chosen mode: glides from one to the other -->
          <span class="tb-mode-plate" :style="plateStyle" aria-hidden="true" />
          <button
            v-for="m in MODES"
            :key="m.key"
            type="button"
            class="tb-mode-btn"
            :aria-pressed="prepMode === m.prep"
            @click="emit('setPrepMode', m.prep)"
          >
            <q-icon :name="m.icon" size="16px" />{{ $t(m.label) }}
            <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ $t(m.hint) }} ({{ m.key }})</q-tooltip>
          </button>
        </div>
      </template>
    </div>

    <!-- Where we are: map ▾ › level ▾ (GM: own view; players follow the GM) -->
    <nav v-if="ready && mapStore.currentStage" class="tb-where" :aria-label="$t('game.toolbar.location')">
      <template v-if="isMJ">
        <component :is="mapStore.maps.length > 1 ? 'button' : 'span'" :type="mapStore.maps.length > 1 ? 'button' : undefined" class="sg-crumb" :class="{ 'sg-crumb--static': mapStore.maps.length <= 1 }">
          <q-icon name="mdi-map-outline" size="18px" />
          <span class="tb-map">{{ mapStore.currentMap?.name ?? '' }}</span>
          <q-icon v-if="mapStore.maps.length > 1" name="mdi-chevron-down" size="16px" />
          <q-menu v-if="mapStore.maps.length > 1" class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]" transition-show="jump-down" transition-hide="jump-up" :transition-duration="150">
            <q-list dense style="min-width: 220px">
              <q-item-label header>{{ $t('game.toolbar.switchMap') }}</q-item-label>
              <q-item
                v-for="m in mapStore.maps"
                :key="m.id"
                v-close-popup
                clickable
                :class="{ 'sg-current': m.id === mapStore.currentMapId }"
                @click="mapStore.setCurrentMap(m.id)"
              >
                <q-item-section><span class="sg-name">{{ m.name }}</span></q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </component>
        <span class="tb-sep" aria-hidden="true">›</span>
        <button type="button" class="sg-crumb" :aria-label="$t('game.scene.levelSelect')">
          <span class="tb-level">{{ levelName(mapStore.currentStage) }}</span>
          <q-icon name="mdi-chevron-down" size="16px" />
          <q-menu class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]" transition-show="jump-down" transition-hide="jump-up" :transition-duration="150">
            <q-list dense style="min-width: 260px">
              <q-item-label header>{{ $t('game.scene.levelSelect') }}</q-item-label>
              <q-item
                v-for="s in levelsTopDown"
                :key="s.id"
                v-close-popup
                clickable
                :class="{ 'sg-current': s.id === mapStore.currentStage.id }"
                @click="mapStore.currentStageLevel = s.level"
              >
                <q-item-section>
                  <span class="sg-name">{{ levelName(s) }}</span>
                  <span v-if="hasOwnName(s)" class="sg-kicker">{{ $t('game.scene.level', { n: s.level }) }}</span>
                </q-item-section>
                <q-item-section v-if="s.id === mapStore.activatedStageId" side>
                  <span class="sg-chip sg-chip--gold">{{ $t('game.toolbar.playersShort') }}</span>
                </q-item-section>
              </q-item>
              <template v-if="!playersHere">
                <q-separator />
                <q-item v-close-popup clickable @click="mapStore.activateStageForAll(mapStore.currentStage.id)">
                  <q-item-section avatar><q-icon name="mdi-account-arrow-right-outline" size="18px" /></q-item-section>
                  <q-item-section>{{ $t('game.toolbar.sendPlayersHere') }}</q-item-section>
                </q-item>
              </template>
            </q-list>
          </q-menu>
        </button>
        <span v-if="playersHere" class="sg-chip sg-chip--gold">
          <q-icon name="mdi-account-group" size="13px" />{{ $t('game.toolbar.playersHere') }}
        </span>
        <span v-else-if="playersStageLabel" class="tb-elsewhere">{{ playersStageLabel }}</span>
      </template>
      <template v-else-if="mapStore.sortedStages.length > 1">
        <span class="tb-map tb-muted">{{ mapStore.currentMap?.name ?? '' }}</span>
        <span class="tb-sep" aria-hidden="true">›</span>
        <span class="tb-level">{{ levelName(mapStore.currentStage) }}</span>
      </template>
      <span v-else class="tb-level">{{ mapStore.currentMap?.name ?? '' }}</span>
    </nav>
    <span v-else />

    <!-- Session: music, time and weather, settings, interface -->
    <div class="tb-side tb-side--end">
      <template v-if="ready">
        <button
          v-if="playlistStore.isPlaying && playlistStore.currentTrack"
          type="button"
          class="tb-np"
          :aria-label="$t('game.toolbar.nowPlaying', { title: playlistStore.currentTrack.title })"
          @click="emit('openPanel', 'playlist')"
        >
          <span class="bars" aria-hidden="true"><i /><i /><i /></span>
          <span class="tb-np-title">{{ playlistStore.currentTrack.title }}</span>
        </button>

        <button v-if="mapStore.currentStage" type="button" class="sg-pill" :aria-label="$t('game.toolbar.sky')">
          <q-icon :name="weatherIcon" size="18px" class="tb-gold" />
          <span v-if="dayNightEnabled" class="tb-time">{{ timeLabel }}</span>
          <span class="tb-muted">{{ weatherLabel }}</span>
          <q-menu class="sg-pop sg-sky" anchor="bottom right" self="top right" :offset="[0, 6]" max-height="calc(100vh - 72px)" transition-show="jump-down" transition-hide="jump-up" :transition-duration="150">
            <div class="sky-body">
              <template v-if="isMJ">
                <GameDayNightPanel :isMJ="isMJ" :enabled="dayNightEnabled" />
                <GameWeatherPanel :isMJ="isMJ" />
              </template>
              <p v-else class="sky-read">
                <span v-if="dayNightEnabled" class="tb-time">{{ timeLabel }}</span>
                <span>{{ weatherLabel }}</span>
                <span class="tb-muted">{{ $t('game.toolbar.skyByGm') }}</span>
              </p>
            </div>
          </q-menu>
        </button>

        <span class="tb-vsep" aria-hidden="true" />
        <button v-if="isMJ" type="button" class="sg-btn sg-btn--sm" :aria-label="$t('game.toolbar.settings')" @click="emit('openSettings')">
          <q-icon name="mdi-cog-outline" size="20px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ $t('game.toolbar.settings') }}</q-tooltip>
        </button>
        <button type="button" class="sg-btn sg-btn--sm" :aria-label="$t('game.shortcuts.title')" @click="emit('shortcuts')">
          <q-icon name="mdi-keyboard-outline" size="20px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ $t('game.shortcuts.title') }} (?)</q-tooltip>
        </button>
        <button
          type="button"
          class="sg-btn sg-btn--sm tb-cursors"
          :aria-pressed="showCursors"
          :aria-label="showCursors ? $t('game.toolbar.cursorsShown') : $t('game.toolbar.cursorsHidden')"
          @click="emit('toggleCursors')"
        >
          <q-icon :name="showCursors ? 'mdi-cursor-default-outline' : 'mdi-cursor-default-click-outline'" size="20px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ showCursors ? $t('game.toolbar.cursorsShown') : $t('game.toolbar.cursorsHidden') }} (P)</q-tooltip>
        </button>
        <button type="button" class="sg-btn sg-btn--sm" :aria-label="$t('game.toolbar.companion')" @click="emit('companion')">
          <q-icon name="mdi-cellphone-text" size="20px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ $t('game.toolbar.companion') }}</q-tooltip>
        </button>
        <button type="button" class="sg-btn sg-btn--sm" :aria-label="$t('game.toolbar.hideUi')" @click="emit('toggleUi')">
          <q-icon name="mdi-eye-off-outline" size="20px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ $t('game.toolbar.hideUi') }} (H)</q-tooltip>
        </button>
      </template>
      <button
        type="button"
        class="sg-btn sg-btn--sm"
        :aria-label="isFullscreen ? $t('game.toolbar.exitFullscreen') : $t('game.toolbar.fullscreen')"
        @click="emit('toggleFullscreen')"
      >
        <q-icon :name="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'" size="20px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle">{{ isFullscreen ? $t('game.toolbar.exitFullscreen') : $t('game.toolbar.fullscreen') }}</q-tooltip>
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import { PlaylistStore } from 'src/stores/playlist';
import GameDayNightPanel from 'src/components/game/weather/GameDayNightPanel.vue';
import GameWeatherPanel from 'src/components/game/weather/GameWeatherPanel.vue';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'rules' | 'combat' | 'encounter' | 'chat' | 'playlist' | null;

const props = defineProps<{
  campaignName: string;
  isMJ: boolean;
  status: string;
  statusLabel: string;
  /** False while the game is loading or could not be loaded: no status menu, no panels. */
  ready: boolean;
  isFullscreen: boolean;
  dayNightEnabled: boolean;
  /** GM's own mode: building tools shown, portals / pins / spawn point editable. */
  prepMode: boolean;
  /** The others' live cursors are drawn on this device. */
  showCursors: boolean;
}>();

const emit = defineEmits<{
  setPrepMode: [prep: boolean];
  back: [];
  changeStatus: [status: string];
  openPanel: [panel: Exclude<Panel, null>];
  openSettings: [];
  toggleFullscreen: [];
  toggleUi: [];
  shortcuts: [];
  companion: [];
  toggleCursors: [];
}>();

const { t } = useI18n();
const mapStore = MapStore();
const playlistStore = PlaylistStore();

const STATUSES = [
  { value: 'Preparation', label: 'campaign.card.statusPrep', icon: 'mdi-hammer-wrench' },
  { value: 'Active', label: 'campaign.card.statusActive', icon: 'mdi-play-circle-outline' },
  { value: 'Paused', label: 'campaign.card.statusPaused', icon: 'mdi-pause-circle-outline' },
  { value: 'Ended', label: 'campaign.card.statusEnded', icon: 'mdi-stop-circle-outline' },
] as const;

const MODES = [
  { key: '1', prep: false, icon: 'mdi-dice-d20-outline', label: 'game.toolDock.modePlay', hint: 'game.toolDock.modePlayHint' },
  { key: '2', prep: true, icon: 'mdi-hammer-wrench', label: 'game.toolDock.modePrep', hint: 'game.toolDock.modePrepHint' },
] as const;

// Plate of the chosen mode, measured on the buttons (their text sets their width).
const modeRef = ref<HTMLElement | null>(null);
const plate = ref<{ x: number; w: number } | null>(null);
function placePlate() {
  const btn = modeRef.value?.querySelector<HTMLElement>('.tb-mode-btn[aria-pressed="true"]');
  plate.value = btn ? { x: btn.offsetLeft, w: btn.offsetWidth } : null;
}
const plateStyle = computed(() => (plate.value
  ? { width: `${plate.value.w}px`, transform: `translateX(${plate.value.x}px)` }
  : { opacity: 0 }));
watch(() => [props.prepMode, props.ready, props.isMJ], () => { void nextTick(placePlate); });
onMounted(() => {
  void nextTick(placePlate);
  // The display font loads late: measure again once it is there.
  void document.fonts?.ready.then(placePlate);
});

// A level named like its map (or not named) shows as "Level n": never "Map > Map".
function hasOwnName(s: { name?: string | null }) {
  return !!s.name && s.name !== mapStore.currentMap?.name;
}
function levelName(s: { name?: string | null; level: number }) {
  return hasOwnName(s) ? s.name! : t('game.scene.level', { n: s.level });
}

// Where the players are (the GM's level choice only changes the GM's own view).
const activatedStage = computed(() => {
  const id = mapStore.activatedStageId;
  if (!id) return null;
  for (const m of mapStore.maps) {
    const stage = m.stages?.find((s) => s.id === id);
    if (stage) return { stage, mapName: m.name ?? '' };
  }
  return null;
});
const playersHere = computed(() => activatedStage.value?.stage.id === mapStore.currentStage?.id);
// Levels like a building's floors: the highest on top (same order as the Maps panel).
const levelsTopDown = computed(() => [...mapStore.sortedStages].reverse());
const playersStageLabel = computed(() => {
  const a = activatedStage.value;
  if (!a || playersHere.value) return '';
  const name = a.stage.name && a.stage.name !== a.mapName ? `${a.mapName} › ${a.stage.name}` : a.mapName;
  return t('game.scene.playersElsewhere', { name });
});

const timeLabel = computed(() => {
  const h = mapStore.currentStage?.timeOfDay ?? 12;
  const hours = Math.floor(h) % 24;
  const mins = Math.round((h % 1) * 60) % 60;
  return `${String(hours).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
});

// Same list as the weather panel.
const WEATHER: Record<string, { key: string; icon: string }> = {
  none: { key: 'none', icon: 'mdi-weather-sunny' },
  rain_light: { key: 'rainLight', icon: 'mdi-weather-rainy' },
  rain_heavy: { key: 'rainHeavy', icon: 'mdi-weather-pouring' },
  storm: { key: 'storm', icon: 'mdi-weather-lightning-rainy' },
  fog: { key: 'fog', icon: 'mdi-weather-fog' },
  wind: { key: 'wind', icon: 'mdi-weather-windy' },
  snow: { key: 'snow', icon: 'mdi-weather-snowy' },
  blizzard: { key: 'blizzard', icon: 'mdi-weather-snowy-heavy' },
  sandstorm: { key: 'sandstorm', icon: 'mdi-weather-dust' },
  ash: { key: 'ash', icon: 'mdi-fire' },
};
const weather = computed(() => WEATHER[mapStore.currentStage?.weatherType ?? 'none'] ?? WEATHER.none!);
const isNight = computed(() => {
  const h = mapStore.currentStage?.timeOfDay ?? 12;
  return props.dayNightEnabled && (h < 6 || h >= 20);
});
const weatherIcon = computed(() => (weather.value.key === 'none' && isNight.value ? 'mdi-weather-night' : weather.value.icon));
const weatherLabel = computed(() => t(`game.weather.${weather.value.key}`));
</script>

<style scoped>
.sg-topbar {
  position: relative;
  z-index: 3000;
  flex: 0 0 var(--sg-bar);
  height: var(--sg-bar);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  padding: 0 var(--sg-gap);
  background: linear-gradient(180deg, rgba(4, 8, 15, 0.97), rgba(4, 8, 15, 0.9));
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
}
.tb-side { display: flex; align-items: center; gap: 8px; min-width: 0; }
.tb-side--end { justify-content: flex-end; gap: 4px; }
.tb-emblem { width: 26px; height: 26px; flex-shrink: 0; color: var(--gold); }
.tb-camp { font-family: var(--font-display); font-size: 1.2rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; max-width: 260px; }
.tb-status { display: inline-flex; align-items: center; gap: 4px; padding: 4px; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.tb-status:hover { background: var(--night-1); }
.tb-status:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.tb-muted { color: var(--ink-muted); }
.tb-gold { color: var(--gold); }

.tb-where { display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 0; } .tb-where > .sg-chip { flex-shrink: 0; }
.sg-crumb {
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  font: inherit;
  min-width: 0; max-width: 280px;
}
.sg-crumb:hover { border-color: var(--line-soft); background: var(--night-1); color: var(--ink); }
.sg-crumb--static { cursor: default; }
.sg-crumb--static:hover { border-color: transparent; background: none; color: var(--ink-muted); }

.tb-mode { position: relative; display: inline-flex; flex-shrink: 0; padding: 2px; gap: 2px; border: 1px solid var(--line-soft); border-radius: 6px; background: var(--night-0); }
.tb-mode-plate {
  position: absolute;
  top: 2px;
  left: 0;
  height: 26px;
  border-radius: 4px;
  background: var(--night-2);
  box-shadow: inset 0 0 0 1px var(--line);
  pointer-events: none;
  transition: transform var(--sg-in) var(--sg-ease), width var(--sg-in) var(--sg-ease);
}
.tb-mode-btn {
  position: relative;
  height: 26px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.12s, transform 80ms var(--sg-ease);
}
.tb-mode-btn:hover { color: var(--ink); }
.tb-mode-btn:active { transform: scale(0.96); }
.tb-mode-btn:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.tb-mode-btn[aria-pressed='true'] { color: var(--gold); }
.tb-map { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tb-level { font-family: var(--font-display); font-size: 1.05rem; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tb-sep { color: var(--ink-muted); opacity: 0.6; }
.tb-elsewhere { font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; }

.tb-np {
  height: 36px;
  max-width: 200px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  font: inherit;
}
.tb-np:hover { background: var(--night-1); color: var(--ink); }
.tb-np:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.tb-np-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; }
.bars i { width: 3px; background: var(--gold); }
.bars i:nth-child(1) { height: 6px; }
.bars i:nth-child(2) { height: 12px; }
.bars i:nth-child(3) { height: 9px; }

.sg-pill {
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: var(--night-1);
  color: var(--ink);
  cursor: pointer;
  font: inherit;
  white-space: nowrap;
}
.sg-pill:hover { border-color: rgba(253, 200, 0, 0.45); }
.tb-time { font-family: var(--font-display); font-size: 1.05rem; color: var(--gold); }
.tb-vsep { width: 1px; height: 24px; margin: 0 6px; background: var(--line-soft); }
</style>

<style>
/* Heure et météo : volet sous la pastille (rattaché à <body>). */
.sg-sky .sky-body { display: flex; flex-direction: column; gap: 12px; padding: 12px; }
.sg-sky .sky-read { margin: 0; display: flex; flex-direction: column; gap: 4px; padding: 4px; min-width: 200px; }
</style>
