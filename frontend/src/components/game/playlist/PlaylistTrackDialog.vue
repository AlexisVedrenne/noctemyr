<template>
  <q-dialog v-model="open">
    <div class="noc-dialog noc-dialog--wide">
      <div class="noc-dialog__bar" />
      <div class="noc-dialog__header">
        <div class="noc-dialog__icon">
          <q-icon name="mdi-music-note-plus" size="16px" />
        </div>
        <span class="noc-dialog__title">{{ t('game.playlistPanel.dialogAddTrackTitle') }}</span>
        <q-btn flat round dense size="sm" icon="mdi-close" color="blue-grey-3" @click="open = false" />
      </div>
      <div class="noc-dialog__body">
        <div class="track-source-pills">
          <button
            v-for="opt in sourceOptions"
            :key="opt.value"
            class="source-pill"
            :class="{ 'source-pill--active': form.sourceType === opt.value }"
            @click="form.sourceType = opt.value"
          >
            <q-icon :name="opt.icon" size="13px" class="q-mr-xs" />
            {{ opt.label }}
          </button>
        </div>

        <q-input
          v-model="form.title"
          outlined dense dark color="primary"
          :label="t('game.playlistPanel.trackTitleLabel')"
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-format-title" color="primary" size="16px" />
          </template>
        </q-input>

        <template v-if="form.sourceType === 'file'">
          <div class="field-hint">{{ t('game.playlistPanel.fileHint') }}</div>
          <div class="track-picker-row">
            <q-btn no-caps dense icon="mdi-music-box-outline" :label="t('game.playlistPanel.chooseBtn')" class="btn-pick" @click="openPicker" />
            <div v-if="form.mediaFileId" class="audio-badge">
              <q-icon name="mdi-music-note" size="14px" color="primary" />
              <span>{{ t('game.playlistPanel.fileSelected') }}</span>
              <q-btn flat round dense icon="mdi-close" size="xs" @click="form.mediaFileId = undefined" />
            </div>
          </div>
        </template>

        <template v-if="form.sourceType === 'youtube'">
          <q-input
            v-model="form.youtubeUrl"
            outlined dense dark color="primary"
            :label="t('game.playlistPanel.youtubeUrlLabel')"
            placeholder="https://www.youtube.com/watch?v=..."
            class="dialog-input"
            clearable
          >
            <template #prepend><q-icon name="mdi-youtube" color="red-4" size="16px" /></template>
          </q-input>
          <div v-if="youtubeId" class="youtube-preview">
            <img :src="`https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`" class="yt-thumb" alt="thumbnail" />
            <span class="yt-id">{{ youtubeId }}</span>
          </div>
        </template>
      </div>
      <div class="noc-dialog__footer">
        <button class="btn-cancel" @click="open = false">{{ t('common.cancel') }}</button>
        <q-btn no-caps unelevated :label="t('game.playlistPanel.addTrackBtn')" class="btn-submit" :disable="!canSubmit" @click="submit" />
      </div>
    </div>

    <MediaPickerDialog
      v-model="pickerOpen"
      :folders="folders"
      :creat-folder="creatingFolder"
      accept="audio/*"
      @refresh="refreshFolders"
      @select="(id) => { form.mediaFileId = id; }"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';

/** Add a track (campaign audio file or YouTube URL) to a playlist. */
const props = defineProps<{ playlistId: string }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();

const emptyForm = () => ({
  title: '',
  sourceType: 'file' as 'file' | 'youtube',
  mediaFileId: undefined as string | undefined,
  youtubeUrl: undefined as string | undefined,
});
const form = ref(emptyForm());
watch(open, (isOpen) => { if (isOpen) form.value = emptyForm(); });

const sourceOptions = computed(() => [
  { value: 'file' as const, label: t('game.playlistPanel.sourceFile'), icon: 'mdi-music-box-outline' },
  { value: 'youtube' as const, label: t('game.playlistPanel.sourceYoutube'), icon: 'mdi-youtube' },
]);

const youtubeId = computed(() =>
  form.value.youtubeUrl?.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null,
);

// A track needs its source: a picked file, or a recognizable YouTube link.
const canSubmit = computed(() =>
  form.value.sourceType === 'file' ? !!form.value.mediaFileId : !!youtubeId.value,
);

async function submit() {
  if (!canSubmit.value) return;
  const { title, sourceType, mediaFileId, youtubeUrl } = form.value;
  await playlistStore.addTrack(props.playlistId, {
    title,
    sourceType,
    mediaFileId: sourceType === 'file' ? mediaFileId ?? null : null,
    youtubeUrl: sourceType === 'youtube' ? youtubeUrl ?? null : null,
  });
  open.value = false;
}

// ── Campaign media folders, loaded when the picker is first opened ──
const pickerOpen = ref(false);
const folders = ref<MediaFolder[]>([]);
const creatingFolder = computed<CreatingFolder>(() => ({
  entityId: campaignStore.currentCampaignId ?? '',
  entityType: 'Campaign',
  name: null,
  parentId: null,
}));

async function refreshFolders() {
  const cid = campaignStore.currentCampaignId;
  if (cid) folders.value = await mediaStore.fetchAllFolder('Campaign', cid);
}

async function openPicker() {
  pickerOpen.value = true;
  await refreshFolders();
}
</script>

<style scoped lang="scss">
@use './playlist-dialog';
/* ── Track source pills ───────────────────────────────── */
.track-source-pills {
  display: flex;
  gap: 8px;
}
.source-pill {
  display: flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 20px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(165, 180, 252, 0.55);
  font-size: 12px;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  transition: all 150ms;

  &:hover { border-color: rgba(167, 139, 250, 0.40); color: rgba(165, 180, 252, 0.85); }
  &--active { border-color: rgba(99, 102, 241, 0.60); background: rgba(99, 102, 241, 0.15); color: #A78BFA; }
}

/* ── Track picker ─────────────────────────────────────── */
.track-picker-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.btn-pick {
  background: rgba(99, 102, 241, 0.15) !important;
  border: 1px solid rgba(167, 139, 250, 0.25) !important;
  color: #A78BFA !important;
  border-radius: 8px !important;
}
.audio-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(99, 102, 241, 0.25);
  border-radius: 6px;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.80);
}
.field-hint {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.40);
}

/* ── YouTube preview ──────────────────────────────────── */
.youtube-preview {
  display: flex;
  align-items: center;
  gap: 10px;
}
.yt-thumb {
  width: 100px;
  height: 56px;
  object-fit: cover;
  border-radius: 5px;
  border: 1px solid rgba(167, 139, 250, 0.20);
}
.yt-id {
  font-size: 11px;
  font-family: 'JetBrains Mono', monospace;
  color: rgba(165, 180, 252, 0.50);
}
</style>
