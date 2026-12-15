<template>
  <teleport to="body">
    <div class="wardrobe-backdrop" @click.stop="emit('close')" @contextmenu.prevent />
    <div class="sg-pop wardrobe-panel" role="dialog" :aria-label="t('game.wardrobe.title')" :style="panelStyle">
      <div class="wardrobe-header">
        <q-icon name="mdi-tshirt-crew-outline" size="16px" />
        <span>{{ t('game.wardrobe.title') }}</span>
      </div>

      <div v-if="loading" class="wardrobe-empty">
        <q-spinner size="18px" />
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
            <q-icon name="mdi-check" size="12px" />
          </div>
          <q-tooltip class="sg-pop">{{ img.name }}</q-tooltip>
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

/* Night surface with a gold thread, as the HUD's menus (.sg-pop gives the tokens) */
.wardrobe-panel {
  width: 220px;
  max-height: 300px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--sg-surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  color: var(--ink);
  font-family: var(--font-mono);
  animation: wardrobe-in var(--sg-in) var(--sg-ease) backwards;
}
@keyframes wardrobe-in { from { opacity: 0; transform: translateY(6px); } }

.wardrobe-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 6px;
  font-family: var(--font-display);
  font-size: 1rem;
  color: var(--ink);
}
.wardrobe-header .q-icon { color: var(--gold); }

.wardrobe-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-size: 0.75rem;
  line-height: 1.5;
  text-align: center;
  color: var(--ink-muted);
}
.wardrobe-empty .q-spinner { color: var(--gold); }

.wardrobe-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 4px 10px 10px;
  overflow-y: auto;
}

.wardrobe-thumb {
  position: relative;
  aspect-ratio: 1;
  padding: 0;
  overflow: hidden;
  border-radius: 6px;
  border: 2px solid var(--line-soft);
  background: var(--night-0);
  cursor: pointer;
  transition: border-color 0.12s;
}
.wardrobe-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.wardrobe-thumb:hover { border-color: var(--gold-line); }
.wardrobe-thumb.active { border-color: var(--gold); }
.wardrobe-thumb:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.wardrobe-thumb:disabled { cursor: wait; }

.active-check {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--gold);
  color: #111827;
}

.wardrobe-error {
  margin: 0 10px 10px;
  padding: 6px 10px;
  border-radius: 4px;
  background: rgba(220, 38, 38, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.4);
  color: #FECACA;
  font-size: 0.75rem;
}
</style>
