<template>
  <!-- Cycle off: a compact switch to turn it on, where the clock would be -->
  <button
    v-if="isMJ && !enabled"
    type="button"
    class="daynight-enable"
    :aria-label="synced ? $t('game.dayNight.enableAll') : $t('game.dayNight.enable')"
    @click="setEnabled(true)"
  >
    <q-icon name="mdi-weather-sunset" size="14px" />
    <span>{{ $t('game.dayNight.enableShort') }}</span>
    <q-tooltip :delay="300">{{ synced ? $t('game.dayNight.enableAll') : $t('game.dayNight.enable') }}</q-tooltip>
  </button>
  <div v-else-if="isMJ" class="daynight-panel">
    <div class="panel-header">
      <q-icon :name="timeIcon" size="13px" class="time-icon" />
      <span class="time-label">{{ formatTime(localTime) }}</span>
      <span v-if="synced" class="sync-badge" role="note" :aria-label="$t('game.dayNight.synced')">
        <q-icon name="mdi-link-variant" size="12px" />
        <q-tooltip :delay="300">{{ $t('game.dayNight.synced') }}</q-tooltip>
      </span>
      <button
        type="button"
        class="daynight-off"
        :aria-label="$t('game.dayNight.disable')"
        @click="setEnabled(false)"
      >
        <q-icon name="mdi-power" size="13px" />
        <q-tooltip :delay="300">{{ $t('game.dayNight.disable') }}</q-tooltip>
      </button>
    </div>

    <!-- Clock dial — drag to set time, wraps midnight naturally -->
    <div
      ref="clockRef"
      class="clock-wrap"
      role="slider"
      tabindex="0"
      :aria-label="$t('game.dayNight.clockLabel')"
      aria-valuemin="0"
      aria-valuemax="24"
      :aria-valuenow="localTime"
      :aria-valuetext="formatTime(localTime)"
      @mousedown="startDrag"
      @touchstart.prevent="startDrag"
      @keydown="onClockKey"
    >
      <q-tooltip :delay="600">{{ $t('game.dayNight.clockHint') }}</q-tooltip>
      <svg class="clock-svg" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <!-- Night arc (20h → 6h) -->
        <path :d="nightArcPath" fill="none" stroke="rgba(99,102,241,0.28)" stroke-width="3.5" />
        <!-- Day arc (6h → 20h) -->
        <path :d="dayArcPath" fill="none" stroke="rgba(245,158,11,0.38)" stroke-width="3.5" />

        <!-- Tick marks -->
        <line
          v-for="h in 24"
          :key="h"
          :x1="tickOuter(h - 1).x" :y1="tickOuter(h - 1).y"
          :x2="tickInner(h - 1).x" :y2="tickInner(h - 1).y"
          :stroke="(h - 1) % 6 === 0 ? 'rgba(167,139,250,0.60)' : (h - 1) % 3 === 0 ? 'rgba(167,139,250,0.30)' : 'rgba(167,139,250,0.15)'"
          :stroke-width="(h - 1) % 6 === 0 ? 1.5 : 0.8"
        />

        <!-- Cardinal labels: 0, 6, 12, 18 -->
        <text
          v-for="(lbl, i) in ['0', '6', '12', '18']" :key="lbl"
          :x="labelPos(i * 6).x" :y="labelPos(i * 6).y"
          text-anchor="middle" dominant-baseline="central"
          class="clock-label"
        >{{ lbl }}</text>

        <!-- Hour hand -->
        <line
          x1="40" y1="40"
          :x2="handEnd.x" :y2="handEnd.y"
          stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"
        />

        <!-- Center -->
        <circle cx="40" cy="40" r="3" fill="#F59E0B" />
        <circle cx="40" cy="40" r="1.4" fill="rgba(20,17,56,0.95)" />
      </svg>
    </div>

    <!-- Fine controls -->
    <div class="time-btns">
      <button class="time-btn" type="button" @click="adjustTime(-1)">−1h</button>
      <button class="time-btn" type="button" @click="adjustTime(-0.25)">−15m</button>
      <button class="time-btn" type="button" @click="adjustTime(0.25)">+15m</button>
      <button class="time-btn" type="button" @click="adjustTime(1)">+1h</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
// `enabled`: day / night cycle on for this level (off: only a switch to turn it on).
defineProps<{ isMJ: boolean; enabled: boolean }>();
const mapStore = MapStore();
const campaignStore = CampaignStore();
/** Day / night shared by every level of the map. */
const synced = computed(() => !!mapStore.currentMap?.syncDayNight);

/** Reloads the levels: after a failed save, show what the server (and the players) have. */
async function reloadFromServer() {
  if (campaignStore.currentCampaignId) await mapStore.fetchAll(campaignStore.currentCampaignId);
}

async function setEnabled(on: boolean) {
  const stage = mapStore.currentStage;
  const campaignId = campaignStore.currentCampaignId;
  if (!stage || !campaignId) return;
  try {
    await mapStore.saveStageConfig({ ...stage, dayNightEnabled: on }, campaignId);
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

// Keyboard: arrows = 15 min, Page up / down = 1 h.
function onClockKey(e: KeyboardEvent) {
  const steps: Record<string, number> = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25, PageUp: 1, PageDown: -1 };
  const delta = steps[e.key];
  if (delta === undefined) return;
  e.preventDefault();
  e.stopPropagation();
  adjustTime(delta);
}
const localTime = ref(mapStore.currentStage?.timeOfDay ?? 12);
const clockRef  = ref<HTMLElement | null>(null);

watch(
  () => mapStore.currentStage?.timeOfDay,
  (t) => { if (t !== undefined) localTime.value = t; },
);

// ── Geometry ─────────────────────────────────────────────────────────────────

const CX = 40, CY = 40;

function polarToXY(hour: number, r: number) {
  const angle = (hour / 24) * 2 * Math.PI - Math.PI / 2;
  return { x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle) };
}

function tickOuter(h: number) { return polarToXY(h, 36); }
function tickInner(h: number) {
  const r = h % 6 === 0 ? 29 : h % 3 === 0 ? 31 : 33;
  return polarToXY(h, r);
}
function labelPos(h: number) { return polarToXY(h, 23); }

const handEnd = computed(() => polarToXY(localTime.value, 25));

// Day arc: 6h → 20h = 210° (> 180° → large-arc = 1), clockwise
const dayArcPath = computed(() => {
  const s = polarToXY(6,  34);
  const e = polarToXY(20, 34);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A 34 34 0 1 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
});

// Night arc: 20h → 6h = 150° (< 180° → large-arc = 0), clockwise
const nightArcPath = computed(() => {
  const s = polarToXY(20, 34);
  const e = polarToXY(6,  34);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A 34 34 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
});

// ── Icons ─────────────────────────────────────────────────────────────────────

const timeIcon = computed(() => {
  const h = localTime.value;
  if (h >= 6  && h < 8)  return 'mdi-weather-sunset-up';
  if (h >= 8  && h < 17) return 'wb_sunny';
  if (h >= 17 && h < 20) return 'mdi-weather-sunset-down';
  return 'dark_mode';
});

// ── Server sync ───────────────────────────────────────────────────────────────

let timeDebounce: ReturnType<typeof setTimeout> | null = null;

function setTime(v: number) {
  localTime.value = v;
  const stageId = mapStore.currentStage?.id;
  if (!stageId) return;
  mapStore.patchStageTimeOfDay(stageId, v);
  if (timeDebounce) clearTimeout(timeDebounce);
  timeDebounce = setTimeout(() => {
    timeDebounce = null;
    api.put(`map/stage/${stageId}/time`, { timeOfDay: v }).catch(async (e: unknown) => {
      notify.errorNotify(apiErrorMessage(e));
      await reloadFromServer();
    });
  }, 400);
}

function adjustTime(delta: number) {
  const t = ((localTime.value + delta) % 24 + 24) % 24;
  setTime(Math.round(t * 4) / 4);
}

// ── Drag interaction ──────────────────────────────────────────────────────────

function updateFromEvent(e: MouseEvent | TouchEvent) {
  const el = clockRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width  / 2;
  const cy = rect.top  + rect.height / 2;
  const clientX = e instanceof TouchEvent ? e.touches[0]!.clientX : e.clientX;
  const clientY = e instanceof TouchEvent ? e.touches[0]!.clientY : e.clientY;
  let angle = Math.atan2(clientY - cy, clientX - cx) + Math.PI / 2;
  if (angle < 0) angle += 2 * Math.PI;
  let hours = (angle / (2 * Math.PI)) * 24;
  hours = Math.round(hours * 4) / 4;
  if (hours >= 24) hours = 0;
  setTime(hours);
}

function onMove(e: MouseEvent | TouchEvent) {
  e.preventDefault();
  updateFromEvent(e);
}

function stopDrag() {
  window.removeEventListener('mousemove', onMove);
  window.removeEventListener('mouseup',   stopDrag);
  window.removeEventListener('touchmove', onMove);
  window.removeEventListener('touchend',  stopDrag);
}

function startDrag(e: MouseEvent | TouchEvent) {
  updateFromEvent(e);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup',   stopDrag);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend',  stopDrag);
}

onBeforeUnmount(stopDrag);

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatTime(h: number): string {
  const hours = Math.floor(h) % 24;
  const mins  = Math.round((h % 1) * 60);
  return `${String(hours).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
}
</script>

<style scoped lang="scss">
.daynight-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 10px 8px;
  background: rgba(20, 17, 56, 0.88);
  backdrop-filter: blur(16px) saturate(1.4);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid rgba(245, 158, 11, 0.20);
  border-radius: 12px;
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.05);
  width: 148px;
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 5px;
}

.daynight-off {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #C7D2FE;
  cursor: pointer;

  &:hover { background: rgba(255, 255, 255, 0.08); color: #EEF2FF; }
}

.daynight-enable {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid rgba(245, 158, 11, 0.35);
  background: rgba(20, 17, 56, 0.88);
  color: #FDE68A;
  font-size: 12px;
  cursor: pointer;

  &:hover { border-color: rgba(245, 158, 11, 0.7); }
}

.clock-wrap:focus-visible {
  outline: 2px solid #A5B4FC;
  outline-offset: 2px;
  border-radius: 50%;
}

.time-icon { color: #F59E0B; }

.time-label {
  font-family: 'Inter', monospace;
  font-size: 12px;
  font-weight: 600;
  color: rgba(245, 158, 11, 0.90);
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.clock-wrap {
  width: 100%;
  cursor: crosshair;
  user-select: none;
}

.clock-svg {
  width: 100%;
  height: auto;
  display: block;
}

.clock-label {
  font-family: 'Inter', sans-serif;
  font-size: 7.5px;
  fill: rgba(167, 139, 250, 0.50);
}

.time-btns {
  display: flex;
  gap: 3px;
}

.time-btn {
  flex: 1;
  box-sizing: border-box;
  min-width: 0;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.18);
  border-radius: 5px;
  color: rgba(245, 158, 11, 0.65);
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  padding: 3px 0;
  cursor: pointer;
  transition: background 120ms, color 120ms;

  &:hover { background: rgba(245, 158, 11, 0.16); color: #F59E0B; }
}
</style>
