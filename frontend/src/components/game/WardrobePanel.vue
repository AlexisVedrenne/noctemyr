<template>
  <teleport to="body">
    <div class="wardrobe-backdrop" @click.stop="emit('close')" @contextmenu.prevent />
    <div class="wardrobe-panel" :style="panelStyle">
      <div class="wardrobe-accent-bar" />
      <div class="wardrobe-header">
        <q-icon name="mdi-tshirt-crew" color="accent" size="14px" />
        <span>Garde-robe</span>
      </div>

      <div v-if="loading" class="wardrobe-empty">
        <q-spinner color="primary" size="18px" />
      </div>
      <div v-else-if="images.length === 0" class="wardrobe-empty">Aucune image dans ce dossier.</div>
      <div v-else class="wardrobe-grid">
        <button
          v-for="img in images"
          :key="img.id"
          class="wardrobe-thumb"
          :class="{ active: img.id === currentSkinId }"
          :title="img.name"
          @click.stop="setSkin(img.id)"
        >
          <img :src="`${baseUrl}/media/file/${img.id}?thumbnail=true`" :alt="img.name" />
          <div v-if="img.id === currentSkinId" class="active-check">
            <q-icon name="check" color="white" size="12px" />
          </div>
        </button>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { api } from 'src/boot/axios';

interface WardrobeImage { id: string; name: string; mimeType: string }

const props = defineProps<{
  characterId: string;
  position: { x: number; y: number };
  currentSkinId?: string | undefined;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'skinSet', characterId: string): void;
}>();

const baseUrl = api.defaults.baseURL ?? '';
const loading = ref(true);
const images = ref<WardrobeImage[]>([]);

onMounted(async () => {
  try {
    const { data } = await api.get<WardrobeImage[]>(`character/${props.characterId}/wardrobe`);
    images.value = data;
  } finally {
    loading.value = false;
  }
});

async function setSkin(mediaFileId: string) {
  await api.put(`character/${props.characterId}/wardrobe/skin`, { mediaFileId });
  emit('skinSet', props.characterId);
  emit('close');
}

const panelStyle = computed(() => ({
  position: 'fixed' as const,
  left: props.position.x + 'px',
  top: props.position.y + 'px',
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
</style>
