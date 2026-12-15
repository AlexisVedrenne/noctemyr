<template>
  <q-dialog v-model="open" persistent maximized-mobile>
    <div class="seuil-dialog seuil-dialog--wide stamp-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('tokenStamp.title')" :subtitle="characterName" :title-id="titleId" icon="mdi-stamper" @close="requestClose" />

      <div class="seuil-dialog-body">
        <!-- Source image -->
        <div class="stamp-block">
          <span class="stamp-label">{{ t('tokenStamp.source') }}</span>
          <div class="source-row">
            <q-btn no-caps outline color="primary" icon="mdi-account-box-outline"
              :label="t('tokenStamp.fromPortrait')" :disable="!portraitId || busy" @click="loadMedia(portraitId)" />
            <q-btn no-caps outline color="primary" icon="mdi-chess-pawn"
              :label="t('tokenStamp.fromToken')" :disable="!tokenId || busy" @click="loadMedia(tokenId)" />
            <q-btn no-caps outline color="primary" icon="mdi-image-multiple"
              :label="t('tokenStamp.fromMedia')" :disable="busy" @click="pickerOpen = true" />
            <q-btn no-caps outline color="primary" icon="mdi-upload"
              :label="t('tokenStamp.fromFile')" :disable="busy" @click="fileInput?.click()" />
            <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden-input" @change="onFile" />
          </div>
        </div>

        <div class="stamp-main">
          <!-- Preview: drag to move, wheel to zoom; keyboard on the canvas -->
          <div class="preview-wrap">
            <canvas
              ref="canvasRef"
              class="preview"
              :class="{ 'preview--empty': !image }"
              :width="size.w" :height="size.h"
              :style="previewStyle"
              tabindex="0"
              role="img"
              :aria-label="t('tokenStamp.previewLabel')"
              @pointerdown="onPointerDown"
              @wheel.prevent="onWheel"
              @keydown="onKey"
            />
            <div v-if="!image" class="preview-empty">{{ t('tokenStamp.noSource') }}</div>
            <div class="size-info">{{ t('tokenStamp.sizeInfo', { w: size.w, h: size.h }) }}</div>
          </div>

          <!-- Settings -->
          <div class="controls">
            <div class="stamp-block">
              <span class="stamp-label">{{ t('tokenStamp.zoom') }}</span>
              <q-slider v-model="zoom" :min="0.2" :max="5" :step="0.05" color="primary" dark :disable="!image" :aria-label="t('tokenStamp.zoom')" />
            </div>
            <div class="stamp-block">
              <span class="stamp-label">{{ t('tokenStamp.rotation') }} · {{ Math.round(rotation) }}°</span>
              <div class="row items-center no-wrap q-gutter-xs">
                <q-btn flat round dense size="sm" icon="mdi-rotate-left" class="stamp-icon-btn" :disable="!image" :aria-label="t('tokenStamp.rotateLeft')" @click="rotateBy(-90)" />
                <q-slider v-model="rotation" class="col" :min="-180" :max="180" :step="1" color="primary" dark :disable="!image" :aria-label="t('tokenStamp.rotation')" />
                <q-btn flat round dense size="sm" icon="mdi-rotate-right" class="stamp-icon-btn" :disable="!image" :aria-label="t('tokenStamp.rotateRight')" @click="rotateBy(90)" />
              </div>
            </div>
            <div class="stamp-block">
              <span class="stamp-label">{{ t('tokenStamp.frame') }}</span>
              <div class="frame-row" role="group" :aria-label="t('tokenStamp.frame')">
                <button
                  v-for="f in FRAMES" :key="f"
                  type="button"
                  class="frame-btn"
                  :class="{ 'frame-btn--active': frame === f }"
                  :aria-pressed="frame === f"
                  @click="frame = f"
                >{{ t(`tokenStamp.frames.${f}`) }}</button>
              </div>
            </div>
            <div v-if="frame !== 'none'" class="stamp-frame-opts">
              <label class="color-field">
                <span class="stamp-label">{{ t('tokenStamp.frameColor') }}</span>
                <input v-model="frameColor" type="color" :aria-label="t('tokenStamp.frameColor')" />
              </label>
              <div class="stamp-block stamp-thickness">
                <span class="stamp-label">{{ t('tokenStamp.thickness') }}</span>
                <q-slider v-model="thickness" :min="2" :max="40" :step="1" color="primary" dark :aria-label="t('tokenStamp.thickness')" />
              </div>
            </div>
            <div class="row items-center q-gutter-sm no-wrap">
              <q-toggle v-model="withBackground" color="primary" dark :label="t('tokenStamp.background')" />
              <input v-if="withBackground" v-model="backgroundColor" type="color" :aria-label="t('tokenStamp.backgroundColor')" />
            </div>
            <p class="seuil-dialog-hint">{{ t('tokenStamp.savedIn', { folder: targetFolderName }) }}</p>
          </div>
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="busy" @click="requestClose" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" icon="mdi-stamper" :label="t('tokenStamp.create')" :disable="!image || busy" :loading="busy" @click="create" />
      </div>
    </div>

    <MediaPickerDialog
      v-model="pickerOpen"
      :folders="folders"
      :creat-folder="creatingFolder"
      @refresh="emit('refresh')"
      @select="loadMedia"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { useSeuilConfirm } from 'src/composables/useSeuilConfirm';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';

/**
 * Token image generator ("token stamp"): crops an image into a circle, adds a frame, and saves a
 * transparent PNG in the character's media. The PNG has the token's ratio (the circle is centred, the
 * sides transparent) so a 2 x 1 token stays round on the map. Everything is drawn in the browser;
 * images are loaded as blobs through the API (no tainted canvas).
 */
const props = defineProps<{
  characterId: string;
  characterName: string;
  portraitId: string | null;
  tokenId: string | null;
  widthCells: number;
  heightCells: number;
  wardrobeFolderId: string | null;
  folders: MediaFolder[];
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ created: [mediaFileId: string]; refresh: [] }>();
const { t } = useI18n();
const titleId = `stamp-${Math.random().toString(36).slice(2, 8)}`;

const FRAMES = ['none', 'simple', 'double', 'gold', 'dashed'] as const;
type Frame = (typeof FRAMES)[number];
const OUTPUT_HEIGHT = 400;
const MAX_WIDTH = 1200;
const STAMP_FOLDER = 'Jetons';

// Output size: the token's ratio (a 2 x 1 token gives 800 x 400), so the image is not squeezed on the map.
const size = computed(() => {
  const ratio = Math.min(4, Math.max(0.25, (props.widthCells || 1) / (props.heightCells || 1)));
  return { w: Math.min(MAX_WIDTH, Math.round(OUTPUT_HEIGHT * ratio)), h: OUTPUT_HEIGHT };
});
const previewStyle = computed(() => {
  const scale = Math.min(320 / size.value.w, 320 / size.value.h);
  return { width: `${Math.round(size.value.w * scale)}px`, height: `${Math.round(size.value.h * scale)}px` };
});

const canvasRef = ref<HTMLCanvasElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const image = ref<ImageBitmap | null>(null);
const offset = ref({ x: 0, y: 0 });
const zoom = ref(1);
const rotation = ref(0);
const frame = ref<Frame>('simple');
const frameColor = ref('#c9a227');
const thickness = ref(14);
const withBackground = ref(false);
const backgroundColor = ref('#1e1b4b');
const busy = ref(false);
const error = ref('');
const pickerOpen = ref(false);

const creatingFolder = computed<CreatingFolder>(() => ({ entityId: props.characterId, entityType: 'Character', name: null, parentId: null }));

/** Where the PNG goes: the wardrobe folder when set (it becomes an outfit), else "Jetons". */
function findFolder(list: MediaFolder[], id: string): MediaFolder | null {
  for (const f of list) {
    if (f.id === id) return f;
    const hit = findFolder(f.subFolders ?? [], id);
    if (hit) return hit;
  }
  return null;
}
const wardrobeFolder = computed(() => (props.wardrobeFolderId ? findFolder(props.folders, props.wardrobeFolderId) : null));
const targetFolderName = computed(() => wardrobeFolder.value?.name ?? STAMP_FOLDER);

// ── Loading ───────────────────────────────────────────────
async function useBitmap(blob: Blob) {
  error.value = '';
  try {
    const bitmap = await createImageBitmap(blob);
    image.value?.close();
    image.value = bitmap;
    offset.value = { x: 0, y: 0 };
    zoom.value = 1;
    rotation.value = 0;
  } catch {
    error.value = t('tokenStamp.loadError');
  }
}

async function loadMedia(id: string | null) {
  if (!id) return;
  busy.value = true;
  try {
    const { data } = await api.get<Blob>(`media/file/${id}`, { responseType: 'blob' });
    await useBitmap(data);
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    busy.value = false;
  }
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) await useBitmap(file);
}

onBeforeUnmount(() => image.value?.close());

// ── Drawing ───────────────────────────────────────────────
function drawStamp(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  // Always a circle, centred: on a non-square token the image keeps the token's ratio (the map
  // stretches it to the token) and the sides stay transparent, so the token shows round.
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) / 2 - 1;
  const th = frame.value === 'none' ? 0 : thickness.value;

  // Inside of the circle: background, then the image (cover fit, then zoom / rotation / offset).
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (withBackground.value) {
    ctx.fillStyle = backgroundColor.value;
    ctx.fillRect(0, 0, w, h);
  }
  const img = image.value;
  if (img) {
    const cover = (2 * r) / Math.min(img.width, img.height);
    ctx.translate(cx + offset.value.x, cy + offset.value.y);
    ctx.rotate((rotation.value * Math.PI) / 180);
    ctx.scale(cover * zoom.value, cover * zoom.value);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
  }
  ctx.restore();

  if (th <= 0) return;
  const ring = (inset: number, width: number, style: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, r - inset), 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.stroke();
  };
  ctx.save();
  switch (frame.value) {
    case 'simple':
      ring(th / 2, th, frameColor.value);
      break;
    case 'double':
      ring(th * 0.2, th * 0.4, frameColor.value);
      ring(th * 0.8, th * 0.4, frameColor.value);
      break;
    case 'gold': {
      const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, '#7a5c12');
      g.addColorStop(0.35, '#f6dd8c');
      g.addColorStop(0.5, '#b98d24');
      g.addColorStop(0.7, '#f3d679');
      g.addColorStop(1, '#6b4f0e');
      ring(th / 2, th, g);
      ring(th, Math.max(1, th * 0.12), 'rgba(0, 0, 0, 0.55)');
      break;
    }
    case 'dashed':
      ctx.setLineDash([th * 1.2, th * 0.8]);
      ring(th / 2, th, frameColor.value);
      break;
  }
  ctx.restore();
}

function redraw() {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) drawStamp(ctx, canvas.width, canvas.height);
}

watch([image, offset, zoom, rotation, frame, frameColor, thickness, withBackground, backgroundColor, size, canvasRef],
  () => requestAnimationFrame(redraw), { deep: true });

// ── Framing with mouse and keyboard ───────────────────────
/** Canvas pixels per screen pixel (the preview is shown smaller than the output). */
function pixelRatio() {
  const canvas = canvasRef.value;
  return canvas ? canvas.width / canvas.getBoundingClientRect().width : 1;
}

function onPointerDown(e: PointerEvent) {
  if (!image.value) return;
  const canvas = e.currentTarget as HTMLCanvasElement;
  canvas.setPointerCapture(e.pointerId);
  const ratio = pixelRatio();
  let last = { x: e.clientX, y: e.clientY };
  const move = (me: PointerEvent) => {
    offset.value = { x: offset.value.x + (me.clientX - last.x) * ratio, y: offset.value.y + (me.clientY - last.y) * ratio };
    last = { x: me.clientX, y: me.clientY };
  };
  const up = () => {
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
}

function setZoom(v: number) {
  zoom.value = Math.min(5, Math.max(0.2, Math.round(v * 100) / 100));
}

function onWheel(e: WheelEvent) {
  if (image.value) setZoom(zoom.value * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
}

function rotateBy(deg: number) {
  let r = rotation.value + deg;
  if (r > 180) r -= 360;
  if (r < -180) r += 360;
  rotation.value = r;
}

// Arrows move (Shift = faster), + / - zoom, [ / ] turn by 15°.
function onKey(e: KeyboardEvent) {
  if (!image.value) return;
  const step = e.shiftKey ? 40 : 10;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const m = moves[e.key];
  if (m) offset.value = { x: offset.value.x + m[0], y: offset.value.y + m[1] };
  else if (e.key === '+' || e.key === '=') setZoom(zoom.value * 1.1);
  else if (e.key === '-') setZoom(zoom.value / 1.1);
  else if (e.key === '[') rotateBy(-15);
  else if (e.key === ']') rotateBy(15);
  else return;
  e.preventDefault();
  e.stopPropagation();
}

// ── Saving ────────────────────────────────────────────────
// "Jetons" folder created by an earlier try (whose upload failed): reused, never created twice.
let createdFolderId: string | null = null;

async function targetFolderId(): Promise<string> {
  if (wardrobeFolder.value) return wardrobeFolder.value.id;
  if (createdFolderId) return createdFolderId;
  const existing = props.folders.find((f) => f.name.trim().toLowerCase() === STAMP_FOLDER.toLowerCase());
  if (existing) return existing.id;
  const { data } = await api.post<{ folder: { id: string } }>('media/folder', {
    entityId: props.characterId, entityType: 'Character', name: STAMP_FOLDER, parentId: null,
  });
  createdFolderId = data.folder.id;
  emit('refresh');
  return createdFolderId;
}

function slug(name: string) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'jeton';
}

/** Draws the PNG, saves it in the character's media and hands its id back; a failure stays here. */
async function create() {
  if (!image.value) return;
  error.value = '';
  busy.value = true;
  try {
    const out = document.createElement('canvas');
    out.width = size.value.w;
    out.height = size.value.h;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error(t('tokenStamp.loadError'));
    drawStamp(ctx, out.width, out.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      out.toBlob((b) => (b ? resolve(b) : reject(new Error(t('tokenStamp.loadError')))), 'image/png'));
    const folderId = await targetFolderId();
    const form = new FormData();
    form.append('file', new File([blob], `jeton-${slug(props.characterName)}.png`, { type: 'image/png' }));
    form.append('folderId', folderId);
    const { data } = await api.post<{ id: string }>('media/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    emit('refresh');
    emit('created', data.id);
    open.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    busy.value = false;
  }
}

// ── Closing ───────────────────────────────────────────────
const { confirm, open: confirming } = useSeuilConfirm();
/** Cancel, the cross or Escape: asks first once an image is being framed. */
async function requestClose() {
  if (busy.value || confirming.value) return;
  if (!image.value) { open.value = false; return; }
  const ok = await confirm({
    title: t('common.discardTitle'), message: t('common.discardMsg'), confirmLabel: t('common.discardBtn'), danger: true,
  });
  if (ok) open.value = false;
}

useEscapeToCancel(() => { void requestClose(); }, () => confirming.value || pickerOpen.value || !!document.querySelector('.q-menu'));
</script>

<style scoped lang="scss">
/* The window look is .seuil-dialog (seuil.css), the same in the game. */
.stamp-dialog { width: 780px; }
.stamp-block { display: flex; flex-direction: column; gap: 6px; }
.stamp-label {
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--sd-ink-muted);
}
.source-row { display: flex; flex-wrap: wrap; gap: 8px; }
.hidden-input { display: none; }
.stamp-main { display: flex; gap: 24px; flex-wrap: wrap; }
.preview-wrap {
  position: relative;
  flex-shrink: 0;
  width: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.preview {
  border-radius: 4px;
  border: 1px solid var(--sd-line-soft);
  cursor: grab;
  touch-action: none;
  // Checkerboard: shows what stays transparent.
  background-color: var(--sd-night-0);
  background-image:
    linear-gradient(45deg, #0E1B38 25%, transparent 25%), linear-gradient(-45deg, #0E1B38 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #0E1B38 75%), linear-gradient(-45deg, transparent 75%, #0E1B38 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 3px; }
  &--empty { cursor: default; }
}
.preview-empty {
  position: absolute;
  top: 40%;
  left: 0;
  right: 0;
  text-align: center;
  color: var(--sd-ink-muted);
  pointer-events: none;
}
.size-info { font-size: 0.75rem; line-height: 1.5; text-align: center; color: var(--sd-ink-muted); }
.controls { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 14px; }
.stamp-icon-btn { color: var(--sd-gold) !important; }
.frame-row { display: flex; flex-wrap: wrap; gap: 6px; }
.frame-btn {
  padding: 5px 12px;
  border-radius: 4px;
  border: 1px solid var(--sd-line-soft);
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-ink);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  &:hover { border-color: var(--sd-gold-line); }
  &--active { background: var(--sd-gold); color: #111827; border-color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}
.stamp-frame-opts { display: flex; align-items: flex-end; gap: 16px; }
.stamp-thickness { flex: 1; }
.color-field { display: flex; flex-direction: column; gap: 6px; }
input[type='color'] {
  width: 40px;
  height: 30px;
  padding: 2px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: var(--sd-night-0);
  cursor: pointer;
}
</style>
