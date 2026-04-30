<template>
  <div
    class="map-pin-layer"
    :class="{ placing: placingPin && isMJ }"
    :style="{ pointerEvents: (placingPin && isMJ) ? 'auto' : 'none' }"
    @click.self="onLayerClick"
  >
    <MapPinMarker
      v-for="pin in visiblePins"
      :key="pin.id"
      :pin="pin"
      :isMJ="isMJ"
      :gridSize="gridSize"
      :isPreparation="isPreparation"
      :scale="scale"
      @click="$emit('pinClick', $event)"
      @edit="$emit('pinEdit', $event)"
      @dragEnd="onPinDragEnd"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import MapPinMarker from './MapPinMarker.vue';

const props = defineProps<{
  pins: MapPinDto[];
  isMJ: boolean;
  placingPin?: boolean;
  gridSize: number;
  isPreparation: boolean;
  scale?: number | undefined;
}>();

const emit = defineEmits<{
  (e: 'pinClick', pin: MapPinDto): void;
  (e: 'pinEdit', pin: MapPinDto): void;
  (e: 'placePinAt', x: number, y: number): void;
  (e: 'pinDragEnd', pin: MapPinDto, newX: number, newY: number): void;
}>();

const visiblePins = computed(() => {
  const notPickedUp = props.pins.filter((p) => !p.isPickedUp);
  return props.isMJ
    ? notPickedUp
    : notPickedUp.filter((p) => p.isVisibleToPlayers || p.isClickable);
});

function getRelativeCoords(event: MouseEvent): { x: number; y: number } {
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function onLayerClick(event: MouseEvent) {
  const { x, y } = getRelativeCoords(event);
  emit('placePinAt', x, y);
}

function onPinDragEnd(pin: MapPinDto, newX: number, newY: number) {
  emit('pinDragEnd', pin, newX, newY);
}
</script>

<style scoped>
.map-pin-layer {
  position: absolute;
  inset: 0;
  z-index: 12;
}
.map-pin-layer > * {
  pointer-events: auto;
}
.map-pin-layer.placing {
  cursor: crosshair;
}
</style>
