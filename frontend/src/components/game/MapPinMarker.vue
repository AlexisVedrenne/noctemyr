<template>
  <div class="pin-anchor" :style="anchorStyle">
    <!-- Radius circle: visible to MJ, invisible hotspot to players -->
    <div
      v-if="showRadius"
      class="trigger-radius"
      :class="{
        'trigger-radius--approach': isMJ && pin.triggerOnApproach,
        'trigger-radius--click': isMJ && !pin.triggerOnApproach && pin.isClickable,
        'trigger-radius--clickable': pin.isClickable || isMJ,
      }"
      :style="radiusStyle"
      @click="onClick"
    />

    <div
      v-if="isMJ || pin.isVisibleToPlayers"
      class="pin-marker"
      :class="{
        'pin-marker--hidden': isMJ && !pin.isVisibleToPlayers && !isPreparation,
        'pin-marker--clickable': pin.isClickable || isMJ,
        'pin-marker--dragging': isDragging,
      }"
      @mousedown.stop="onMouseDown"
      @click.stop="onClick"
      @contextmenu.prevent="isMJ && $emit('edit', pin)"
    >
      <q-icon :name="pinIcon" :color="pinColor" size="18px" />

      <q-badge
        v-if="isMJ && !pin.isVisibleToPlayers"
        floating
        color="grey-7"
        rounded
        style="font-size: 7px; padding: 1px 2px; top: -2px; right: -2px"
      >
        <q-icon name="visibility_off" size="7px" />
      </q-badge>
    </div>
    <q-tooltip v-if="pin.title && (isMJ || pin.isVisibleToPlayers)" anchor="top middle" self="bottom middle">
      {{ pin.title }}
    </q-tooltip>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';

const DRAG_THRESHOLD = 5;
const PIN_CENTER_X = 12;
const PIN_CENTER_Y = 12;

const props = defineProps<{
  pin: MapPinDto;
  isMJ: boolean;
  gridSize: number;
  isPreparation: boolean;
  scale?: number | undefined;
}>();

const emit = defineEmits<{
  (e: 'click', pin: MapPinDto): void;
  (e: 'edit', pin: MapPinDto): void;
  (e: 'dragEnd', pin: MapPinDto, newX: number, newY: number): void;
}>();

// Drag state
const isDragging = ref(false);
const dragX = ref(props.pin.posX);
const dragY = ref(props.pin.posY);
let hasDragged = false;
let startClientX = 0;
let startClientY = 0;
let startPosX = 0;
let startPosY = 0;

const anchorStyle = computed(() => ({
  position: 'absolute' as const,
  left: '0px',
  top: '0px',
  transform: `translate3d(${(isDragging.value ? dragX.value : props.pin.posX) - PIN_CENTER_X}px, ${(isDragging.value ? dragY.value : props.pin.posY) - PIN_CENTER_Y * 2}px, 0)`,
  zIndex: isDragging.value ? 20 : 15,
}));

const showRadius = computed(() => {
  if (props.isMJ) return props.isPreparation && (props.pin.triggerOnApproach || props.pin.isClickable);
  return props.pin.isClickable;
});

const radiusStyle = computed(() => {
  const r = Math.max(props.pin.triggerRadius, 0.5) * props.gridSize;
  return {
    width: `${r * 2}px`,
    height: `${r * 2}px`,
    left: `${PIN_CENTER_X - r}px`,
    top: `${PIN_CENTER_Y - r}px`,
  };
});

const pinIcon = computed(() => {
  if (props.pin.type === 'PDF') return 'picture_as_pdf';
  if (props.pin.type === 'Image') return 'image';
  return 'description';
});

const pinColor = computed(() => {
  if (!props.pin.isVisibleToPlayers) return 'grey-5';
  if (props.pin.triggerOnApproach) return 'amber';
  return 'light-blue-3';
});

function onMouseDown(e: MouseEvent) {
  if (!props.isMJ) return;
  e.preventDefault();

  hasDragged = false;
  isDragging.value = false;
  startClientX = e.clientX;
  startClientY = e.clientY;
  startPosX = props.pin.posX;
  startPosY = props.pin.posY;
  dragX.value = props.pin.posX;
  dragY.value = props.pin.posY;

  document.addEventListener('mousemove', onDocMouseMove);
  document.addEventListener('mouseup', onDocMouseUp);
  document.body.style.userSelect = 'none';
}

function onDocMouseMove(e: MouseEvent) {
  const dxClient = e.clientX - startClientX;
  const dyClient = e.clientY - startClientY;
  if (!hasDragged && Math.abs(dxClient) < DRAG_THRESHOLD && Math.abs(dyClient) < DRAG_THRESHOLD) return;

  hasDragged = true;
  isDragging.value = true;
  const s = props.scale ?? 1;
  dragX.value = startPosX + dxClient / s;
  dragY.value = startPosY + dyClient / s;
}

function onDocMouseUp() {
  document.removeEventListener('mousemove', onDocMouseMove);
  document.removeEventListener('mouseup', onDocMouseUp);
  document.body.style.userSelect = '';

  if (hasDragged) {
    emit('dragEnd', props.pin, dragX.value, dragY.value);
  }
  isDragging.value = false;
  hasDragged = false;
}

function onClick() {
  if (hasDragged) return;
  if (props.pin.isClickable || props.isMJ) emit('click', props.pin);
}

onBeforeUnmount(() => {
  document.removeEventListener('mousemove', onDocMouseMove);
  document.removeEventListener('mouseup', onDocMouseUp);
  document.body.style.userSelect = '';
});
</script>

<style scoped>
.pin-anchor {
  pointer-events: none;
  overflow: visible;
}
.pin-marker {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  border-radius: 50% 50% 50% 0;
  background: rgba(15, 15, 25, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.15);
  transition: transform 120ms ease, box-shadow 120ms ease;
}
.pin-marker--clickable {
  cursor: pointer;
}
.pin-marker--clickable:hover {
  transform: scale(1.25);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
}
.pin-marker--dragging {
  cursor: grabbing !important;
  transform: scale(1.3);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.7);
  border-color: rgba(201, 162, 39, 0.6);
  transition: none;
}
.pin-marker--hidden {
  opacity: 0.45;
}
.trigger-radius {
  position: absolute;
  border-radius: 50%;
  pointer-events: auto;
}
.trigger-radius--approach {
  background: rgba(255, 160, 0, 0.10);
  border: 2px dashed rgba(255, 160, 0, 0.80);
}
.trigger-radius--click {
  background: rgba(100, 180, 255, 0.08);
  border: 2px dashed rgba(100, 180, 255, 0.70);
}
.trigger-radius--clickable {
  cursor: pointer;
}
.trigger-radius--approach.trigger-radius--clickable:hover {
  background: rgba(255, 160, 0, 0.18);
}
.trigger-radius--click.trigger-radius--clickable:hover {
  background: rgba(100, 180, 255, 0.16);
}
</style>
