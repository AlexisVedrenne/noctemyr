<template>
  <q-dialog v-model="open" @hide="stop">
    <div class="seuil-dialog seuil-dialog--wide media-picker" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="title" :subtitle="t('media.explorer.pickerSubtitle')" :icon="icon" :title-id="titleId" @close="open = false" />

      <div class="mp-tabs" role="tablist" :aria-label="title">
        <button
          v-for="tb in tabs"
          :key="tb.name"
          type="button"
          role="tab"
          class="mp-tab"
          :class="{ 'mp-tab--on': tab === tb.name }"
          :aria-selected="tab === tb.name"
          @click="tab = tb.name"
        >
          <q-icon :name="tb.icon" size="16px" />{{ tb.label }}
        </button>
      </div>

      <div class="mp-body">
        <MediaExplorer
          v-if="tab === 'media'"
          :modelValue="folders"
          :creatFolder="creatFolder"
          :current-id="currentId"
          :accept="acceptValue"
          @refresh="emit('refresh')"
          @select:file="onSelect"
        />
        <ResourceLibraryBrowser
          v-else
          :current-id="currentId"
          :accept="acceptValue"
          @select:file="onSelect"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { useAudioPreview } from 'src/composables/audio/useAudioPreview';
import MediaExplorer from './MediaExplorer.vue';
import ResourceLibraryBrowser from './ResourceLibraryBrowser.vue';
import type { CreatingFolder, MediaFolder } from './mediaTypes';

/**
 * Pick a file from the entity's media folders or from the user's resource library; closes on pick.
 * Same "Le Seuil" window in the game and outside it.
 */
const props = withDefaults(defineProps<{
  folders: MediaFolder[];
  creatFolder: CreatingFolder;
  /** `accept` filter, "image/*" by default. */
  accept?: string;
  /** File already chosen in the form: marked "Current". */
  currentId?: string | null | undefined;
}>(), { currentId: null });
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ select: [id: string]; refresh: [] }>();

const { t } = useI18n();
const { stop } = useAudioPreview();
const titleId = `mp-${Math.random().toString(36).slice(2, 8)}`;
const tab = ref<'media' | 'resources'>('media');

/** Images by default, in both tabs (the resources held sounds too). */
const acceptValue = computed(() => props.accept ?? 'image/*');
const isAudioPicker = computed(() => acceptValue.value.startsWith('audio'));
const title = computed(() => {
  const accept = props.accept ?? 'image/*';
  if (accept.startsWith('image')) return t('media.explorer.pickerTitleImage');
  if (accept.startsWith('audio')) return t('media.explorer.pickerTitleAudio');
  return t('media.explorer.pickerTitle');
});
const icon = computed(() => (isAudioPicker.value ? 'mdi-music-box-multiple-outline' : 'mdi-image-multiple-outline'));
const tabs = computed(() => [
  { name: 'media' as const, icon: 'mdi-folder-multiple-outline', label: t('map.stageConfig.tabMedia') },
  { name: 'resources' as const, icon: 'mdi-star-outline', label: t('map.stageConfig.tabResources') },
]);

function onSelect(id: string) {
  stop();
  emit('select', id);
  open.value = false;
}
</script>

<style scoped>
.media-picker { width: 1040px; height: min(760px, 88vh); }
.mp-tabs { display: flex; gap: 6px; padding: 0 20px 12px; border-bottom: 1px solid var(--sd-line-soft); flex-shrink: 0; }
.mp-tab {
  height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 16px;
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-ink-muted);
  font-family: var(--sd-mono);
  font-size: 0.8125rem;
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.mp-tab:hover { color: var(--sd-ink); }
.mp-tab:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.mp-tab--on { border-color: var(--sd-gold); color: var(--sd-gold); background: rgba(253, 200, 0, 0.08); }
.mp-body { flex: 1; min-height: 0; }
</style>
