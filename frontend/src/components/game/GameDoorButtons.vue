<template>
  <!-- Door buttons (tous modes pour MJ, hors préparation pour joueurs) -->
  <template v-if="isMJ || campaignStatus !== 'Preparation'">
    <div
      v-for="door in doorButtonList"
      :key="'door-' + door.id"
      class="door-btn"
      :class="{ 'door-btn--locked': door.isDoorLocked, 'door-btn--open': door.isDoorOpen, 'door-btn--prep': campaignStatus === 'Preparation' }"
      :style="{ left: door.sx + 'px', top: door.sy + 'px' }"
      role="button"
      tabindex="0"
      :aria-label="buttonLabel('door', door.isDoorOpen, door.isDoorLocked)"
      @keydown.enter.prevent="campaignStatus !== 'Preparation' ? onDoorClick(door.id, door.isDoorOpen, door.isDoorLocked) : undefined"
      @click.stop="campaignStatus !== 'Preparation' ? onDoorClick(door.id, door.isDoorOpen, door.isDoorLocked) : undefined"
      @dblclick.stop.prevent="isMJ && campaignStatus === 'Preparation' ? emit('wallDblClick', door.id) : undefined"
      @contextmenu.stop.prevent="isMJ ? onDoorRightClick(door.id) : undefined"
    >
      <q-icon
        :name="door.isDoorOpen ? 'mdi-door-open' : 'mdi-door-closed'"
        size="20px"
        :color="door.isDoorLocked ? 'red-4' : 'yellow-6'"
      />
      <q-icon v-if="door.isDoorLocked" name="mdi-lock" size="10px" color="red-4" class="door-lock-badge" />
      <q-tooltip>{{ buttonTooltip('door', door.isDoorOpen, door.isDoorLocked) }}</q-tooltip>
    </div>

    <div
      v-for="win in windowButtonList"
      :key="'window-' + win.id"
      class="door-btn door-btn--window"
      :class="{ 'door-btn--open': win.isDoorOpen, 'door-btn--locked': win.isDoorLocked, 'door-btn--prep': campaignStatus === 'Preparation' }"
      :style="{ left: win.sx + 'px', top: win.sy + 'px' }"
      role="button"
      tabindex="0"
      :aria-label="buttonLabel('window', win.isDoorOpen, win.isDoorLocked)"
      @keydown.enter.prevent="campaignStatus !== 'Preparation' ? onWindowClick(win.id, win.isDoorLocked) : undefined"
      @click.stop="campaignStatus !== 'Preparation' ? onWindowClick(win.id, win.isDoorLocked) : undefined"
      @dblclick.stop.prevent="isMJ && campaignStatus === 'Preparation' ? emit('wallDblClick', win.id) : undefined"
      @contextmenu.stop.prevent="isMJ ? onDoorRightClick(win.id) : undefined"
    >
      <q-icon
        :name="win.isDoorOpen ? 'mdi-window-open-variant' : 'mdi-window-closed-variant'"
        size="18px"
        :color="win.isDoorLocked ? 'red-4' : 'blue-3'"
      />
      <q-icon v-if="win.isDoorLocked" name="mdi-lock" size="10px" color="red-4" class="door-lock-badge" />
      <q-tooltip>{{ buttonTooltip('window', win.isDoorOpen, win.isDoorLocked) }}</q-tooltip>
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { MapStore } from 'src/stores/map';
import { WallStore } from 'src/stores/wall';
import { useDoorSound } from 'src/composables/useDoorSound';
import { isPointSeenBy } from 'src/pixi/visionRaycasting';
import { useI18n } from 'vue-i18n';
import notify from 'src/plugin/notify';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

// Clickable door / window buttons drawn at each opening's midpoint.
// Players only see the ones inside the vision of their viewer tokens.
const props = defineProps<{
  walls: WallDto[];
  viewerTokens: TokenDto[];
  isMJ: boolean;
  campaignStatus: string;
  pan: { x: number; y: number };
  scale: number;
  gridSize: number;
}>();

const emit = defineEmits<{ wallDblClick: [wallId: string] }>();

const map = MapStore();
const wallStore = WallStore();
const { playDoorSound } = useDoorSound();

// Door / window buttons — visible hors mode préparation
// Pour les joueurs : filtrés par vision (midpoint dans le cône du token actif)
const _isDoorVisible = (mx: number, my: number): boolean =>
  props.isMJ || isPointSeenBy(mx, my, props.viewerTokens, props.walls, props.gridSize);

const { t } = useI18n();

function buttonLabel(kind: 'door' | 'window', open: boolean, locked: boolean): string {
  const state = t(open ? 'game.door.stateOpen' : 'game.door.stateClosed');
  const lock = locked ? t('game.door.stateLocked') : '';
  return t(kind === 'door' ? 'game.door.ariaDoor' : 'game.door.ariaWindow', { state, lock });
}

function buttonTooltip(kind: 'door' | 'window', open: boolean, locked: boolean): string {
  if (props.campaignStatus === 'Preparation') return t(props.isMJ ? 'game.door.tooltipPrepGm' : 'game.door.tooltipPrep');
  if (locked) return t(kind === 'door' ? 'game.door.tooltipLocked' : 'game.door.tooltipWindowLocked') + (props.isMJ ? ' — ' + t('game.door.rightClickUnlock') : '');
  const action = kind === 'door'
    ? t(open ? 'game.door.tooltipClose' : 'game.door.tooltipOpen')
    : t(open ? 'game.door.tooltipWindowClose' : 'game.door.tooltipWindowOpen');
  return props.isMJ ? `${action} — ${t('game.door.rightClickLock')}` : action;
}

const doorButtonList = computed(() => {
  // Players see no buttons in preparation; the GM sees them dashed (double-click → sound, right-click → lock).
  if (props.campaignStatus === 'Preparation' && !props.isMJ) return [];
  return props.walls
    .filter((w) => w.type === 'door')
    .filter((w) => _isDoorVisible((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
    .map((w) => ({
      id: w.id,
      isDoorOpen: w.isDoorOpen,
      isDoorLocked: w.isDoorLocked,
      sx: props.pan.x + ((w.x1 + w.x2) / 2) * props.scale,
      sy: props.pan.y + ((w.y1 + w.y2) / 2) * props.scale,
    }));
});

const windowButtonList = computed(() => {
  // Players see no buttons in preparation; the GM sees them dashed (double-click → sound, right-click → lock).
  if (props.campaignStatus === 'Preparation' && !props.isMJ) return [];
  return props.walls
    .filter((w) => w.type === 'window')
    .filter((w) => _isDoorVisible((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
    .map((w) => ({
      id: w.id,
      isDoorOpen: w.isDoorOpen,
      isDoorLocked: w.isDoorLocked,
      sx: props.pan.x + ((w.x1 + w.x2) / 2) * props.scale,
      sy: props.pan.y + ((w.y1 + w.y2) / 2) * props.scale,
    }));
});

function onDoorClick(wallId: string, isDoorOpen: boolean, isDoorLocked: boolean): void {
  if (!props.isMJ && props.campaignStatus !== 'Active') return;
  if (isDoorLocked && !props.isMJ) {
    notify.infoNotify(t('game.door.lockedNotice'));
    return;
  }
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

function onWindowClick(wallId: string, isLocked = false): void {
  if (!props.isMJ && props.campaignStatus !== 'Active') return;
  if (isLocked && !props.isMJ) {
    notify.infoNotify(t('game.door.windowLockedNotice'));
    return;
  }
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const wall = wallStore.getByStage(stageId).find((w) => w.id === wallId);
  playDoorSound(wall?.soundPreset, !wall?.isDoorOpen);
  void wallStore.toggleDoor(stageId, wallId);
}
</script>

<style scoped lang="scss">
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
</style>
