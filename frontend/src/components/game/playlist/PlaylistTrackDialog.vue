<template>
  <q-dialog v-model="open" @hide="stopPreview">
    <div class="seuil-dialog track-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="track ? t('game.playlistPanel.dialogEditTrackTitle') : t('game.playlistPanel.dialogAddTrackTitle')"
        :subtitle="playlistName"
        icon="mdi-music-note-plus"
        :title-id="titleId"
        @close="open = false"
      />
      <q-form class="seuil-dialog-form" @submit="submit">
        <div class="seuil-dialog-body">
          <!-- Source: a campaign audio file or a YouTube link -->
          <div class="td-source" role="radiogroup" :aria-label="t('game.playlistPanel.sourceLabel')">
            <button
              v-for="opt in sourceOptions"
              :key="opt.value"
              type="button"
              role="radio"
              class="td-source-btn"
              :class="{ 'td-source-btn--on': form.sourceType === opt.value }"
              :aria-checked="form.sourceType === opt.value"
              @click="form.sourceType = opt.value"
            >
              <q-icon :name="opt.icon" size="16px" />{{ opt.label }}
            </button>
          </div>

          <q-input
            v-model="form.title"
            :label="t('game.playlistPanel.trackTitleLabel')"
            :placeholder="t('game.playlistPanel.trackTitlePlaceholder')"
            outlined dense stack-label
            maxlength="200"
          >
            <template #prepend><q-icon name="mdi-format-title" size="18px" /></template>
          </q-input>

          <template v-if="form.sourceType === 'file'">
            <div class="td-file">
              <q-btn
                outline no-caps
                icon="mdi-music-box-outline"
                :label="form.mediaFileId ? t('game.playlistPanel.changeFileBtn') : t('game.playlistPanel.chooseBtn')"
                class="td-pick"
                @click="openPicker"
              />
              <template v-if="form.mediaFileId">
                <span class="td-chosen"><q-icon name="mdi-check-circle-outline" size="16px" />{{ t('game.playlistPanel.fileSelected') }}</span>
                <q-btn
                  flat no-caps dense
                  :icon="previewing ? 'mdi-stop' : 'mdi-play'"
                  :label="previewing ? t('game.playlistPanel.stopListen') : t('game.playlistPanel.listen')"
                  @click="togglePreview"
                />
              </template>
            </div>
            <p class="td-hint">{{ t('game.playlistPanel.fileHint') }}</p>
          </template>

          <template v-else>
            <q-input
              v-model="form.youtubeUrl"
              :label="t('game.playlistPanel.youtubeUrlLabel')"
              placeholder="https://www.youtube.com/watch?v=…"
              outlined dense stack-label clearable
              :error="!!form.youtubeUrl && !youtubeId"
              :error-message="t('game.playlistPanel.youtubeInvalid')"
            >
              <template #prepend><q-icon name="mdi-youtube" size="18px" /></template>
            </q-input>
            <div v-if="youtubeId" class="td-yt">
              <img :src="`https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`" alt="" class="td-yt-thumb" />
              <span class="td-hint">{{ youtubeId }}</span>
            </div>
          </template>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="open = false" />
          <q-btn
            unelevated no-caps type="submit"
            class="seuil-dialog-ok"
            :icon="track ? 'mdi-content-save-outline' : 'mdi-plus'"
            :label="track ? t('common.save') : t('game.playlistPanel.addTrackBtn')"
            :disable="!canSubmit"
            :loading="saving"
          />
        </div>
      </q-form>
    </div>

    <MediaPickerDialog
      v-model="pickerOpen"
      :current-id="form.mediaFileId"
      :folders="folders"
      :creat-folder="creatingFolder"
      accept="audio/*"
      @refresh="refreshFolders"
      @select="onPicked"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useLocalAudioMix } from 'src/composables/audio/useLocalAudioMix';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFile, MediaFolder } from 'src/components/media/mediaTypes';

/** Add a track (campaign audio file or YouTube link) to a playlist, or edit `track` when given. */
const props = defineProps<{ playlistId: string; track: PlaylistTrackDto | null }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const titleId = `td-${Math.random().toString(36).slice(2, 8)}`;
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const { musicVolume } = useLocalAudioMix();

const playlistName = computed(() => playlistStore.playlists.find((p) => p.id === props.playlistId)?.name ?? '');

const form = ref({
  title: '',
  sourceType: 'file' as 'file' | 'youtube',
  mediaFileId: null as string | null,
  youtubeUrl: null as string | null,
});
const saving = ref(false);
const error = ref('');

watch(open, (isOpen) => {
  if (!isOpen) return;
  const tr = props.track;
  form.value = {
    title: tr?.title ?? '',
    sourceType: tr?.sourceType ?? 'file',
    mediaFileId: tr?.mediaFileId ?? null,
    youtubeUrl: tr?.youtubeUrl ?? null,
  };
  error.value = '';
});

const sourceOptions = computed(() => [
  { value: 'file' as const, label: t('game.playlistPanel.sourceFile'), icon: 'mdi-music-box-outline' },
  { value: 'youtube' as const, label: t('game.playlistPanel.sourceYoutube'), icon: 'mdi-youtube' },
]);

const youtubeId = computed(() =>
  form.value.youtubeUrl?.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null,
);

// A track needs its source: a picked file, or a recognizable YouTube link.
const canSubmit = computed(() =>
  form.value.sourceType === 'file' ? !!form.value.mediaFileId : !!youtubeId.value,
);

/** A refusal or a failure stays in the dialog, with what was entered. */
async function submit() {
  if (!canSubmit.value || saving.value) return;
  stopPreview();
  const { title, sourceType, mediaFileId, youtubeUrl } = form.value;
  const body = {
    title: title.trim(),
    sourceType,
    mediaFileId: sourceType === 'file' ? mediaFileId : null,
    youtubeUrl: sourceType === 'youtube' ? youtubeUrl : null,
  };
  error.value = '';
  saving.value = true;
  try {
    if (props.track) await playlistStore.updateTrack(props.playlistId, props.track.id, body);
    else await playlistStore.addTrack(props.playlistId, body);
    open.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

// ── Listen to the chosen file before adding it (local only, music volume) ──
const previewing = ref(false);
let preview: HTMLAudioElement | null = null;
function stopPreview() {
  preview?.pause();
  preview = null;
  previewing.value = false;
}
function togglePreview() {
  if (previewing.value) { stopPreview(); return; }
  if (!form.value.mediaFileId) return;
  preview = new Audio(mediaUrl(form.value.mediaFileId));
  preview.volume = musicVolume.value;
  preview.addEventListener('ended', stopPreview);
  previewing.value = true;
  preview.play().catch(() => stopPreview());
}
onBeforeUnmount(stopPreview);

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

/** The file's name fills an empty title (still editable). */
function onPicked(id: string) {
  stopPreview();
  form.value.mediaFileId = id;
  if (!form.value.title.trim()) {
    const all = (list: MediaFolder[]): MediaFile[] => list.flatMap((f) => [...(f.files ?? []), ...all(f.subFolders ?? [])]);
    const file = all(folders.value).find((f) => f.id === id);
    const name = file?.name?.replace(/\.[^.]+$/, '');
    if (name) form.value.title = name;
  }
}
</script>

<style scoped lang="scss">
.track-dialog { width: 480px; }
.td-source { display: flex; gap: 6px; }
.td-source-btn {
  flex: 1;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-ink-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;

  &:hover { color: var(--sd-ink); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
  &--on { border-color: var(--sd-gold); color: var(--sd-gold); background: rgba(253, 200, 0, 0.08); }
}
.td-file { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.td-chosen { display: inline-flex; align-items: center; gap: 4px; color: var(--sd-ink); font-size: 0.8125rem; .q-icon { color: #4ADE80; } }
.td-hint { margin: 0; font-size: 0.75rem; color: var(--sd-ink-muted); }
.td-yt { display: flex; align-items: center; gap: 10px; }
.td-yt-thumb { width: 112px; height: 63px; object-fit: cover; border-radius: 4px; border: 1px solid var(--sd-line-soft); }
</style>
