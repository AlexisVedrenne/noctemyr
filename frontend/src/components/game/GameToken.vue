<template>
  <div class="game-token" :class="{ selected }" @click.stop="onClick" @mousedown.stop="onMouseDown">
    <div class="token-box" :style="boxStyle">
      <q-img v-if="imageUrl" :src="imageUrl" class="token-img" fit="cover" />
      <div v-else class="token-placeholder">{{ initial }}</div>
    </div>
    <p v-if="name" class="token-label">
      {{ name }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  gridSize: number;
  padding?: number;
  sizeRatio?: number;
  widthCells?: number;
  heightCells?: number;
  opacity?: number;
  name: string;
  imageUrl?: string | null;
  selected?: boolean;
}>();

const emit = defineEmits<{ (e: 'select'): void; (e: 'dragStart', ev: MouseEvent): void }>();

const pad = computed(() => props.padding ?? 2);
const ratio = computed(() => (props.sizeRatio && props.sizeRatio > 0 ? props.sizeRatio : 1));
const wCells = computed(() => (props.widthCells && props.widthCells > 0 ? props.widthCells : 1));
const hCells = computed(() => (props.heightCells && props.heightCells > 0 ? props.heightCells : 1));

const widthPx = computed(() => props.gridSize * wCells.value * ratio.value - pad.value * 2);
const heightPx = computed(() => props.gridSize * hCells.value * ratio.value - pad.value * 2);

const boxStyle = computed(() => ({
  width: widthPx.value + 'px',
  height: heightPx.value + 'px',
  opacity: typeof props.opacity === 'number' ? Math.max(0, Math.min(1, props.opacity)) : 1,
}));

const initial = computed(() => (props.name?.trim()?.charAt(0) || 'T').toUpperCase());

function onClick() {
  emit('select');
}
function onMouseDown(e: MouseEvent) {
  emit('dragStart', e);
}
</script>

<style scoped>
.game-token {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 1;
}
.token-box {
  box-sizing: content-box;
}
.token-img,
.token-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 4px;
  overflow: hidden;
}
.token-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-weight: 600;
}
.token-label {
  margin-top: 4px;
  text-align: center;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border-radius: 3px;
  font-size: 0.75rem;
  padding: 0 6px;
  white-space: nowrap;
  max-width: none;
  position: relative;
  left: 50%;
  transform: translateX(-50%);
}
.selected .token-box {
  outline: 3px solid #8b5cf6;
  outline-offset: 0;
  border-radius: 6px;
}
</style>
