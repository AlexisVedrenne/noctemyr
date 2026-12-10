<template>
  <teleport to="body">
    <div class="wardrobe-backdrop" @click.stop="emit('close')" @contextmenu.prevent />
    <div class="wardrobe-panel" role="dialog" :aria-label="t('game.wardrobe.title')" :style="panelStyle">
      <div class="wardrobe-accent-bar" />
      <div class="wardrobe-header">
        <q-icon name="mdi-tshirt-crew" color="accent" size="14px" />
        <span>{{ t('game.wardrobe.title') }}</span>
      </div>

      <div v-if="loading" class="wardrobe-empty">
        <q-spinner color="primary" size="18px" />
      </div>
      <div v-else-if="images.length === 0 && !error" class="wardrobe-empty">{{ t('game.wardrobe.empty') }}</div>
      <div v-else-if="images.length" class="wardrobe-grid">
        <button
          v-for="(img, i) in images"
          :key="img.id"
          :ref="(el) => { if (i === 0) firstThumb = el as HTMLButtonElement | null; }"
          type="button"
          class="wardrobe-thumb"
          :class="{ active: img.id === currentSkinId }"
          :aria-label="img.id === currentSkinId ? t('game.wardrobe.skinActive', { name: img.name }) : t('game.wardrobe.skin', { name: img.name })"
          :aria-pressed="img.id === currentSkinId"
          :disabled="saving"
          @click.stop="setSkin(img.id)"
        >
          <img :src="mediaUrl(img.id, true)" alt="" />
          <div v-if="img.id === currentSkinId" class="active-check">
            <q-icon name="check" color="white" size="12px" />
          </div>
          <q-tooltip>{{ img.name }}</q-tooltip>
        </button>
      </div>

      <div v-if="error" class="wardrobe-error" role="alert">{{ error }}</div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';
import { campaignParams } from 'src/utils/campaignContext';

interface WardrobeImage { id: string; name: string; mimeType: string }

const PANEL_WIDTH = 220;
const PANEL_MAX_HEIGHT = 300;
const MARGIN = 8;

const props = defineProps<{
  characterId: string;
  position: { x: number; y: number };
  currentSkinId?: string | undefined;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'skinSet', characterId: string): void;
}>();

const { t } = useI18n();
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const images = ref<WardrobeImage[]>([]);
const firstThumb = ref<HTMLButtonElement | null>(null);

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  emit('close');
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown, true);
  try {
    const { data } = await api.get<WardrobeImage[]>(`character/${props.characterId}/wardrobe`, { params: campaignParams(props.characterId) });
    images.value = data;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
  await nextTick();
  firstThumb.value?.focus();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));

/** Wears an outfit; a refusal or a failure is shown in the panel, which stays open. */
async function setSkin(mediaFileId: string) {
  error.value = '';
  saving.value = true;
  try {
    await api.put(`character/${props.characterId}/wardrobe/skin`, { mediaFileId }, { params: campaignParams(props.characterId) });
    emit('skinSet', props.characterId);
    emit('close');
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

// Kept inside the window, whatever the token's place on screen.
const panelStyle = computed(() => ({
  position: 'fixed' as const,
  left: Math.max(MARGIN, Math.min(props.position.x, window.innerWidth - PANEL_WIDTH - MARGIN)) + 'px',
  top: Math.max(MARGIN, Math.min(props.position.y, window.innerHeight - PANEL_MAX_HEIGHT - MARGIN)) + 'px',
  zIndex: '9999',
}));
</script>

<style scoped>
.wardrobe-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}

.wardrobe-panel {
  background: rgba(16, 14, 42, 0.92);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(167, 139, 250, 0.22);
  border-radius: 12px;
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  width: 220px;
  max-height: 300px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.wardrobe-accent-bar {
  height: 2px;
  background: linear-gradient(90deg, #6366f1 0%, #a78bfa 55%, #f59e0b 100%);
  flex-shrink: 0;
}

.wardrobe-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.10em;
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.50);
  padding: 8px 10px 4px;
  flex-shrink: 0;
}

.wardrobe-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
}

.wardrobe-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 8px;
  overflow-y: auto;
}

.wardrobe-thumb {
  position: relative;
  aspect-ratio: 1;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid transparent;
  background: rgba(99, 102, 241, 0.08);
  cursor: pointer;
  padding: 0;
  transition: border-color 120ms, box-shadow 120ms;
}

.wardrobe-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.wardrobe-thumb:hover {
  border-color: rgba(167, 139, 250, 0.55);
  box-shadow: 0 0 8px rgba(99, 102, 241, 0.35);
}

.wardrobe-thumb.active {
  border-color: #a78bfa;
  box-shadow: 0 0 10px rgba(167, 139, 250, 0.45);
}

.active-check {
  position: absolute;
  bottom: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(99, 102, 241, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
}

.wardrobe-error {
  margin: 0 10px 10px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 12px;
}
.wardrobe-thumb:focus-visible {
  outline: 2px solid #A5B4FC;
  outline-offset: 1px;
}
.wardrobe-thumb:disabled { cursor: wait; }
</style>
