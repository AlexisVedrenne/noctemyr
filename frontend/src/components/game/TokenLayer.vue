<template>
  <div>
    <div v-for="t in visibleTokens" :key="t.id" :style="tokenStyle(t)" class="token-wrapper">
      <GameToken
        :gridSize="gridSize"
        :name="tokenDisplayName(t)"
        :imageUrl="
          t.character.tokenMediaFileId
            ? `${apiBase}/media/file/${t.character.tokenMediaFileId}?thumbnail=true`
            : t.character.mediaFileId
              ? `${apiBase}/media/file/${t.character.mediaFileId}?thumbnail=true`
              : null
        "
        :sizeRatio="t.character.tokenScaleRatio ?? 1"
        :widthCells="t.character.tokenWidthCells ?? 1"
        :heightCells="t.character.tokenHeightCells ?? 1"
        :opacity="t.character.tokenOpacity ?? 1"
        :selected="t.id === selectedTokenId"
        :conditions="t.conditions ?? []"
        @select="onSelect(t.id)"
        @openSheet="emit('openSheet', t.id)"
        @dragStart="onTokenPointerDown(t, $event)"
        @contextmenu="onTokenContextMenu(t, $event)"
      />
    </div>
    <div ref="hoverCellEl" class="hover-cell" style="display: none; left: 0; top: 0"></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import GameToken from 'src/components/game/GameToken.vue';
import { useGridSnap } from 'src/composables/useGridSnap';
import { useKeyRepeat } from 'src/composables/useKeyRepeat';

const props = defineProps<{
  tokens: TokenDto[];
  gridSize: number;
  mapWidth: number;
  mapHeight: number;
  apiBase: string;
  selectedTokenId: string | null;
  zoom?: number;
  isMJ: boolean;
  currentUserId: string | null;
  visibleTokenIds: Set<string>;
}>();
const emit = defineEmits<{
  (e: 'select', id: string): void;
  (e: 'openSheet', tokenId: string): void;
  (e: 'move', payload: { tokenId: string; x: number; y: number }): void;
  (e: 'moveFinal', payload: { tokenId: string; x: number; y: number }): void;
  (e: 'delete', id: string): void;
  (e: 'contextmenu', payload: { token: TokenDto; screenX: number; screenY: number }): void;
}>();

const visibleTokens = computed(() =>
  props.tokens.filter((t) => props.visibleTokenIds.has(t.id)),
);

function tokenDisplayName(t: TokenDto): string {
  if (props.isMJ) return t.character.name;
  return t.character.hideNameForPlayers ? '' : t.character.name;
}

function isOwner(t: TokenDto): boolean {
  if (props.isMJ) return true;
  return t.character?.owner?.id === props.currentUserId;
}

const { snapToGrid, clampToStage } = useGridSnap(
  () => props.gridSize,
  () => props.mapWidth,
  () => props.mapHeight,
);

function tokenStyle(t: TokenDto): Record<string, string> {
  return {
    position: 'absolute',
    left: '0px',
    top: '0px',
    zIndex: '13',
    transform: `translate3d(${t.positionX}px, ${t.positionY}px, 0) rotate(${t.rotation || 0}deg)`,
  } as Record<string, string>;
}

// Hover preview + dragging
const hoverCellEl = ref<HTMLElement | null>(null);
const dragging = reactive({ active: false, tokenId: '', dx: 0, dy: 0, rectLeft: 0, rectTop: 0 });
let hoverRaf = 0;
let hoverNext: { x: number; y: number } | null = null;
let hoverLast: { x: number; y: number } | null = null;
function showHoverAt(x: number, y: number) {
  if (hoverLast && hoverLast.x === x && hoverLast.y === y) return;
  hoverNext = { x, y };
  if (!hoverRaf) {
    hoverRaf = requestAnimationFrame(() => {
      const el = hoverCellEl.value;
      if (el && hoverNext) {
        el.style.display = 'block';
        el.style.transform = `translate3d(${hoverNext.x}px, ${hoverNext.y}px, 0)`;
        el.style.width = `${props.gridSize}px`;
        el.style.height = `${props.gridSize}px`;
        hoverLast = { ...hoverNext };
      }
      hoverRaf = 0;
    });
  }
}
function hideHover() {
  const el = hoverCellEl.value;
  if (el) el.style.display = 'none';
}
function onTokenPointerDown(t: TokenDto, e: MouseEvent) {
  if (!isOwner(t)) return;
  e.stopPropagation();
  const stageEl = document.querySelector('.map-stage');
  if (!stageEl) return;
  const rect = stageEl.getBoundingClientRect();
  const scale = props.zoom && props.zoom > 0 ? props.zoom : 1;
  const localX = (e.clientX - rect.left) / scale;
  const localY = (e.clientY - rect.top) / scale;
  dragging.active = true;
  dragging.tokenId = t.id;
  dragging.dx = localX - t.positionX;
  dragging.dy = localY - t.positionY;
  dragging.rectLeft = rect.left;
  dragging.rectTop = rect.top;
  const start = snapToGrid(t.positionX, t.positionY);
  showHoverAt(start.x, start.y);
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd, { once: true });
}
function onDragMove(e: MouseEvent) {
  if (!dragging.active) return;
  const scale = props.zoom && props.zoom > 0 ? props.zoom : 1;
  const localX = (e.clientX - dragging.rectLeft) / scale;
  const localY = (e.clientY - dragging.rectTop) / scale;
  const { x, y } = snapToGrid(localX - dragging.dx, localY - dragging.dy);
  const c = clampToStage(x, y, 1, 1);
  showHoverAt(c.x, c.y);
}
function onDragEnd() {
  if (!dragging.active) {
    hideHover();
    return;
  }
  const el = hoverCellEl.value;
  // Read back from transform we set
  let x = 0,
    y = 0;
  if (el) {
    const m = /translate3d\(([-0-9.]+)px,\s*([-0-9.]+)px/.exec(el.style.transform || '');
    if (m) {
      x = parseFloat(m[1] || '0');
      y = parseFloat(m[2] || '0');
    }
  }
  emit('move', { tokenId: dragging.tokenId, x, y });
  emit('moveFinal', { tokenId: dragging.tokenId, x, y });
  dragging.active = false;
  dragging.tokenId = '';
  hideHover();
  window.removeEventListener('mousemove', onDragMove);
}

// Keyboard movement
const keyRepeat = useKeyRepeat();
function getSelectedToken(): TokenDto | null {
  const id = props.selectedTokenId;
  if (!id) return null;
  return (props.tokens || []).find((t) => t.id === id) || null;
}

let keyboardMoveTimeout: ReturnType<typeof setTimeout> | null = null;

function moveSelectedBy(dxCells: number, dyCells: number) {
  const t = getSelectedToken();
  if (!t) return;
  const wCells = t.character.tokenWidthCells ?? 1;
  const hCells = t.character.tokenHeightCells ?? 1;
  const snapped = snapToGrid(t.positionX, t.positionY);
  const target = clampToStage(
    snapped.x + dxCells * props.gridSize,
    snapped.y + dyCells * props.gridSize,
    wCells,
    hCells,
  );
  emit('move', { tokenId: t.id, x: target.x, y: target.y });

  // Émettre moveFinal après 500ms d'inactivité
  if (keyboardMoveTimeout) clearTimeout(keyboardMoveTimeout);
  keyboardMoveTimeout = setTimeout(() => {
    emit('moveFinal', { tokenId: t.id, x: target.x, y: target.y });
  }, 500);
}

function isTypingTarget(el: EventTarget | null) {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName?.toLowerCase() || '';
  if (['input', 'textarea', 'select'].includes(tag)) return true;
  if (node.isContentEditable) return true;
  return false;
}
function onKeyDown(e: KeyboardEvent) {
  if (isTypingTarget(e.target)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Delete') {
    const id = props.selectedTokenId;
    if (!id) return;
    const token = props.tokens.find((t) => t.id === id);
    if (token && !isOwner(token)) return;
    e.preventDefault();
    keyRepeat.clear();
    emit('delete', id);
    return;
  }
  const key = e.key as 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) return;
  e.preventDefault();
  const dir: [number, number] =
    key === 'ArrowUp'
      ? [0, -1]
      : key === 'ArrowDown'
        ? [0, 1]
        : key === 'ArrowLeft'
          ? [-1, 0]
          : [1, 0];
  keyRepeat.trigger(() => moveSelectedBy(dir[0], dir[1]));
}
function onKeyUp() {
  keyRepeat.clear();
  // Si on relâche la touche, déclencher moveFinal immédiatement
  if (keyboardMoveTimeout) {
    clearTimeout(keyboardMoveTimeout);
    const t = getSelectedToken();
    if (t) {
      emit('moveFinal', { tokenId: t.id, x: t.positionX, y: t.positionY });
    }
  }
}
onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  keyRepeat.clear();
});
function onTokenContextMenu(t: TokenDto, e: MouseEvent) {
  if (!isOwner(t)) return;
  emit('contextmenu', { token: t, screenX: e.clientX, screenY: e.clientY });
}
// Emits wrappers
function onSelect(id: string) {
  const token = props.tokens.find((t) => t.id === id);
  if (token && !isOwner(token)) return;
  emit('select', id);
}
</script>

<style scoped>
.token-wrapper {
  transition: transform 0.5s ease-in-out;
  will-change: transform;
}
.hover-cell {
  position: absolute;
  pointer-events: none;
  box-sizing: border-box;
  border: 2px dashed rgba(139, 92, 246, 0.9);
  border-radius: 4px;
  background: rgba(139, 92, 246, 0.1);
  z-index: 2;
}
</style>
