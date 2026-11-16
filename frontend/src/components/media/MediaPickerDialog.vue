<template>
  <q-dialog v-model="open">
    <div class="media-picker">
      <q-tabs v-model="tab" dense dark align="left" class="picker-tabs">
        <q-tab name="media" icon="mdi-folder-multiple-outline" :label="$t('map.stageConfig.tabMedia')" />
        <q-tab name="resources" icon="mdi-star-outline" :label="$t('map.stageConfig.tabResources')" />
      </q-tabs>
      <q-tab-panels v-model="tab" animated dark>
        <q-tab-panel name="media" class="q-pa-none">
          <MediaExplorer
            :modelValue="folders"
            :creatFolder="creatFolder"
            v-bind="accept ? { accept } : {}"
            @refresh="emit('refresh')"
            @select:file="onSelect"
          />
        </q-tab-panel>
        <q-tab-panel name="resources" class="q-pa-none">
          <ResourceLibraryBrowser
            v-bind="accept ? { accept } : {}"
            @select:file="onSelect"
          />
        </q-tab-panel>
      </q-tab-panels>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaExplorer from './MediaExplorer.vue';
import ResourceLibraryBrowser from './ResourceLibraryBrowser.vue';
import type { CreatingFolder, MediaFolder } from './mediaTypes';

/** Pick a file from the entity's media folders or from the user's resource library; closes on pick. */
defineProps<{
  folders: MediaFolder[];
  creatFolder: CreatingFolder;
  /** `accept` filter, "image/*" by default. */
  accept?: string;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ select: [id: string]; refresh: [] }>();

const { t: $t } = useI18n();
const tab = ref<'media' | 'resources'>('media');

function onSelect(id: string) {
  emit('select', id);
  open.value = false;
}
</script>

<style scoped>
.media-picker {
  width: 90rem;
  max-width: 80vw;
  background: rgba(14, 12, 28, 0.98);
  border-radius: 12px;
  overflow: hidden;
}
</style>
