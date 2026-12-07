<template>
  <div
    v-for="light in lights"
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
    role="button"
    tabindex="0"
    :aria-label="markerLabel(light)"
    @pointerdown.stop="onLightPointerDown($event, light)"
    @dblclick.stop="emit('edit', light)"
    @keydown.enter.prevent="emit('edit', light)"
    @contextmenu.stop.prevent="onLightRightClick(light)"
  >
    <q-icon name="mdi-lightbulb" size="16px" />
    <q-tooltip :delay="300">{{ markerLabel(light) }}<br>{{ t('game.lightMarker.hint') }}</q-tooltip>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { MapStore } from 'src/stores/map';
import { LightSourceStore } from 'src/stores/lightSource';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

// GM light source markers: drag to move, right-click to toggle, double-click to edit.
const props = defineProps<{
  lights: LightSourceDto[];
  pan: { x: number; y: number };
  scale: number;
  placingLight: boolean;
}>();

const emit = defineEmits<{ edit: [light: LightSourceDto] }>();

const map = MapStore();
const lightSourceStore = LightSourceStore();
const { t } = useI18n();

function markerLabel(light: LightSourceDto): string {
  const state = light.isActive ? t('game.lightMarker.on') : t('game.lightMarker.off');
  return light.label ? t('game.lightMarker.named', { name: light.label, state }) : t('game.lightMarker.unnamed', { state });
}

/** Store actions change nothing when they fail: the marker stays as the server has it; say why. */
async function safely(action: () => Promise<void>) {
  try {
    await action();
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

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

async function onLightRightClick(light: LightSourceDto) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await safely(() => lightSourceStore.updateLight(stageId, light.id, { isActive: !light.isActive }));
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
    const dx = (me.clientX - dl.startScreenX) / props.scale;
    const dy = (me.clientY - dl.startScreenY) / props.scale;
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
    await safely(() => lightSourceStore.updateLight(stageId, state.id, { positionX: state.currentX, positionY: state.currentY }));
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', () => { void onUp(); }, { once: true });
}
</script>

<style scoped lang="scss">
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
</style>
