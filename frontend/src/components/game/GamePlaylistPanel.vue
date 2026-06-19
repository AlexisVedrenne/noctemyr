<template>
  <div class="playlist-panel">
    <!-- Header -->
    <div class="panel-header">
      <q-icon name="mdi-playlist-music" color="primary" size="18px" />
      <div class="panel-title">{{ $t('game.panel.playlist') }}</div>
      <q-btn
        v-if="isMJ"
        dense flat round size="sm"
        icon="mdi-plus" color="primary"
        @click="openCreatePlaylist"
      >
        <q-tooltip>{{ $t('game.playlistPanel.tooltipNew') }}</q-tooltip>
      </q-btn>
    </div>

    <!-- Lecture en cours (tout le monde) -->
    <div v-if="playlistStore.isPlaying && playlistStore.currentTrack" class="now-playing">
      <div class="now-playing-bar" />
      <div class="now-playing-content">
        <q-icon name="mdi-music-note" size="14px" color="green-4" class="pulse-icon" />
        <div class="now-playing-text">
          <div class="now-playing-label">{{ $t('game.playlistPanel.nowPlayingLabel') }}</div>
          <div class="now-playing-title">{{ playlistStore.currentTrack.title || $t('game.playlistPanel.noTrackTitle') }}</div>
        </div>
        <div class="now-playing-badges">
          <q-badge v-if="playlistStore.loopTrack" color="indigo-6" :label="$t('game.playlistPanel.loopTrackBadge')" />
          <q-badge v-if="playlistStore.loopPlaylist" color="purple-6" :label="$t('game.playlistPanel.loopPlaylistBadge')" />
        </div>
        <q-btn v-if="isMJ" flat round dense size="xs" icon="mdi-stop" color="red-4" @click="onStop">
          <q-tooltip>{{ $t('game.playlistPanel.tooltipStop') }}</q-tooltip>
        </q-btn>
      </div>
    </div>

    <!-- Volume local (tout le monde) -->
    <div class="volume-section">
      <div class="volume-row">
        <q-icon name="mdi-music-note" size="14px" color="purple-3" />
        <span class="volume-label">{{ $t('game.playlistPanel.volumeMusic') }}</span>
        <q-slider
          v-model="musicVolume"
          :min="0" :max="1" :step="0.05"
          color="purple-5" class="volume-slider"
        />
        <span class="volume-val">{{ Math.round(musicVolume * 100) }}%</span>
      </div>
      <div class="volume-row">
        <q-icon name="mdi-weather-windy" size="14px" color="blue-3" />
        <span class="volume-label">{{ $t('game.playlistPanel.volumeAmbient') }}</span>
        <q-slider
          v-model="ambientVolume"
          :min="0" :max="1" :step="0.05"
          color="blue-5" class="volume-slider"
        />
        <span class="volume-val">{{ Math.round(ambientVolume * 100) }}%</span>
      </div>
      <div class="volume-row">
        <q-icon name="mdi-weather-lightning-rainy" size="14px" color="teal-3" />
        <span class="volume-label">{{ $t('game.playlistPanel.volumeWeather') }}</span>
        <q-slider
          v-model="weatherVolume"
          :min="0" :max="1" :step="0.05"
          color="teal-5" class="volume-slider"
        />
        <span class="volume-val">{{ Math.round(weatherVolume * 100) }}%</span>
      </div>
      <div class="volume-row">
        <q-icon name="mdi-bell-ring-outline" size="14px" color="orange-3" />
        <span class="volume-label">{{ $t('game.playlistPanel.volumeSfx') }}</span>
        <q-slider
          v-model="sfxVolume"
          :min="0" :max="1" :step="0.05"
          color="orange-5" class="volume-slider"
        />
        <span class="volume-val">{{ Math.round(sfxVolume * 100) }}%</span>
      </div>
    </div>

    <!-- Liste playlists (MJ seulement) -->
    <template v-if="isMJ">
      <div v-if="playlistStore.playlists.length === 0 && !playlistStore.loading" class="empty-state">
        <q-icon name="mdi-playlist-music-outline" size="40px" class="empty-icon" />
        <div class="empty-text">{{ $t('game.playlistPanel.emptyText') }}</div>
        <q-btn no-caps unelevated icon="mdi-plus" :label="$t('game.playlistPanel.createFirstBtn')" class="btn-create-first" @click="openCreatePlaylist" />
      </div>

      <div v-else class="playlists-body">
        <q-expansion-item
          v-for="pl in playlistStore.playlists"
          :key="pl.id"
          class="playlist-item"
          :model-value="expandedPlaylists.has(pl.id)"
          @update:model-value="(v) => v ? expandedPlaylists.add(pl.id) : expandedPlaylists.delete(pl.id)"
        >
          <template #header="{ expanded }">
            <q-icon
              :name="expanded ? 'mdi-chevron-down' : 'mdi-chevron-right'"
              size="16px" color="purple-3"
            />
            <span class="playlist-name">{{ pl.name }}</span>
            <div class="playlist-actions" @click.stop>
              <q-btn flat round dense size="xs" icon="mdi-pencil-outline" color="blue-grey-4" @click="openRename(pl)">
                <q-tooltip>{{ $t('game.playlistPanel.tooltipRename') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-delete-outline" color="red-4" @click="onDeletePlaylist(pl.id)">
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-plus" color="primary" @click="openAddTrack(pl.id)">
                <q-tooltip>{{ $t('game.playlistPanel.tooltipAddTrack') }}</q-tooltip>
              </q-btn>
            </div>
          </template>

          <div class="track-list">
            <div v-if="pl.tracks.length === 0" class="track-empty">
              {{ $t('game.playlistPanel.trackEmpty') }}
            </div>
            <div
              v-for="track in sortedTracks(pl)"
              :key="track.id"
              class="track-row"
              :class="{ 'track-row--active': playlistStore.currentTrack?.id === track.id && playlistStore.isPlaying }"
            >
              <q-icon
                :name="track.sourceType === 'youtube' ? 'mdi-youtube' : 'mdi-music-note'"
                :color="track.sourceType === 'youtube' ? 'red-4' : 'primary'"
                size="14px"
                class="track-icon"
              />
              <span class="track-title">{{ track.title || $t('game.playlistPanel.noTrackTitle') }}</span>

              <div class="track-actions">
                <q-btn flat round dense size="xs" icon="mdi-play" color="green-4" @click="onPlay(pl, track)">
                  <q-tooltip>{{ $t('game.playlistPanel.tooltipPlay') }}</q-tooltip>
                </q-btn>
                <q-btn flat round dense size="xs" icon="mdi-delete-outline" color="red-4" @click="onDeleteTrack(pl.id, track.id)">
                  <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
                </q-btn>
              </div>
            </div>

            <div v-if="pl.tracks.length > 0" class="loop-row">
              <div class="loop-toggle">
                <q-toggle v-model="loopTrack" dense color="indigo-5" size="sm" />
                <span class="loop-label">{{ $t('game.playlistPanel.loopTrack') }}</span>
              </div>
              <div class="loop-toggle">
                <q-toggle v-model="loopPlaylist" dense color="purple-5" size="sm" />
                <span class="loop-label">{{ $t('game.playlistPanel.loopPlaylist') }}</span>
              </div>
            </div>
          </div>
        </q-expansion-item>
      </div>
    </template>

    <!-- Dialog créer / renommer playlist -->
    <q-dialog v-model="showPlaylistDialog">
      <div class="noc-dialog">
        <div class="noc-dialog__bar" />
        <div class="noc-dialog__header">
          <div class="noc-dialog__icon">
            <q-icon name="mdi-playlist-music" size="16px" />
          </div>
          <span class="noc-dialog__title">{{ editingPlaylist ? $t('game.playlistPanel.dialogRenameTitle') : $t('game.playlistPanel.dialogCreateTitle') }}</span>
          <q-btn flat round dense size="sm" icon="mdi-close" color="blue-grey-3" @click="showPlaylistDialog = false" />
        </div>
        <div class="noc-dialog__body">
          <q-input
            v-model="playlistNameInput"
            outlined dense dark color="primary"
            :label="$t('game.playlistPanel.playlistNameLabel')"
            class="dialog-input"
            @keyup.enter="submitPlaylist"
            autofocus
          >
            <template #prepend>
              <q-icon name="mdi-playlist-edit" color="primary" size="16px" />
            </template>
          </q-input>
        </div>
        <div class="noc-dialog__footer">
          <button class="btn-cancel" @click="showPlaylistDialog = false">{{ $t('common.cancel') }}</button>
          <q-btn no-caps unelevated :label="$t('game.playlistPanel.submitBtn')" class="btn-submit" @click="submitPlaylist" />
        </div>
      </div>
    </q-dialog>

    <!-- Dialog ajouter une piste -->
    <q-dialog v-model="showTrackDialog">
      <div class="noc-dialog noc-dialog--wide">
        <div class="noc-dialog__bar" />
        <div class="noc-dialog__header">
          <div class="noc-dialog__icon">
            <q-icon name="mdi-music-note-plus" size="16px" />
          </div>
          <span class="noc-dialog__title">{{ $t('game.playlistPanel.dialogAddTrackTitle') }}</span>
          <q-btn flat round dense size="sm" icon="mdi-close" color="blue-grey-3" @click="showTrackDialog = false" />
        </div>
        <div class="noc-dialog__body">
          <div class="track-source-pills">
            <button
              v-for="opt in sourceOptions"
              :key="opt.value"
              class="source-pill"
              :class="{ 'source-pill--active': trackForm.sourceType === opt.value }"
              @click="trackForm.sourceType = opt.value"
            >
              <q-icon :name="opt.icon" size="13px" class="q-mr-xs" />
              {{ opt.label }}
            </button>
          </div>

          <q-input
            v-model="trackForm.title"
            outlined dense dark color="primary"
            :label="$t('game.playlistPanel.trackTitleLabel')"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-format-title" color="primary" size="16px" />
            </template>
          </q-input>

          <template v-if="trackForm.sourceType === 'file'">
            <div class="field-hint">{{ $t('game.playlistPanel.fileHint') }}</div>
            <div class="track-picker-row">
              <q-btn no-caps dense icon="mdi-music-box-outline" :label="$t('game.playlistPanel.chooseBtn')" class="btn-pick" @click="openAudioExplorer = true" />
              <div v-if="trackForm.mediaFileId" class="audio-badge">
                <q-icon name="mdi-music-note" size="14px" color="primary" />
                <span>{{ $t('game.playlistPanel.fileSelected') }}</span>
                <q-btn flat round dense icon="mdi-close" size="xs" @click="trackForm.mediaFileId = undefined" />
              </div>
            </div>
          </template>

          <template v-if="trackForm.sourceType === 'youtube'">
            <q-input
              v-model="trackForm.youtubeUrl"
              outlined dense dark color="primary"
              :label="$t('game.playlistPanel.youtubeUrlLabel')"
              placeholder="https://www.youtube.com/watch?v=..."
              class="dialog-input"
              clearable
            >
              <template #prepend><q-icon name="mdi-youtube" color="red-4" size="16px" /></template>
            </q-input>
            <div v-if="trackYoutubeId" class="youtube-preview">
              <img :src="`https://img.youtube.com/vi/${trackYoutubeId}/mqdefault.jpg`" class="yt-thumb" alt="thumbnail" />
              <span class="yt-id">{{ trackYoutubeId }}</span>
            </div>
          </template>
        </div>
        <div class="noc-dialog__footer">
          <button class="btn-cancel" @click="showTrackDialog = false">{{ $t('common.cancel') }}</button>
          <q-btn no-caps unelevated :label="$t('game.playlistPanel.addTrackBtn')" class="btn-submit" @click="submitTrack" />
        </div>
      </div>
    </q-dialog>

    <!-- MediaExplorer pour audio -->
    <q-dialog v-model="openAudioExplorer">
      <div style="width: 90rem; max-width: 80vw; background: rgba(14,12,28,0.98); border-radius: 12px; overflow: hidden;">
        <q-tabs v-model="audioExplorerTab" dense dark align="left" class="picker-tabs">
          <q-tab name="media" icon="mdi-folder-multiple-outline" :label="$t('game.playlistPanel.mediasTab')" />
          <q-tab name="resources" icon="mdi-star-outline" :label="$t('game.playlistPanel.resourcesTab')" />
        </q-tabs>
        <q-tab-panels v-model="audioExplorerTab" animated dark>
          <q-tab-panel name="media" class="q-pa-none">
            <MediaExplorer
              :modelValue="folders"
              :baseFileUrl="`media/file`"
              :creatFolder="creatingFolder"
              accept="audio/*"
              @refresh="refreshFolders"
              @select:file="selectAudioFile"
            />
          </q-tab-panel>
          <q-tab-panel name="resources" class="q-pa-none">
            <ResourceLibraryBrowser accept="audio/*" @select:file="selectAudioFile" />
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import { useLocalAudioMix } from 'src/composables/useLocalAudioMix';
import type { PlaylistDto, PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import ResourceLibraryBrowser from 'src/components/media/ResourceLibraryBrowser.vue';

defineProps<{ isMJ: boolean }>();

const { t } = useI18n();

const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const { musicVolume, ambientVolume, weatherVolume, sfxVolume } = useLocalAudioMix();

const expandedPlaylists = ref<Set<string>>(new Set());
const loopTrack = ref(false);
const loopPlaylist = ref(false);

const showPlaylistDialog = ref(false);
const playlistNameInput = ref('');
const editingPlaylist = ref<PlaylistDto | null>(null);

const showTrackDialog = ref(false);
const addingToPlaylistId = ref('');
const trackForm = ref({
  title: '',
  sourceType: 'file' as 'file' | 'youtube',
  mediaFileId: undefined as string | undefined,
  youtubeUrl: undefined as string | undefined,
});

const openAudioExplorer = ref(false);
const audioExplorerTab = ref<'media' | 'resources'>('media');
const folders = ref([]);
const creatingFolder = ref({ entityId: '', entityType: 'Campaign', name: null as string | null, parentId: null as string | null });

const sourceOptions = computed(() => [
  { value: 'file' as const, label: t('game.playlistPanel.sourceFile'), icon: 'mdi-music-box-outline' },
  { value: 'youtube' as const, label: t('game.playlistPanel.sourceYoutube'), icon: 'mdi-youtube' },
]);

const trackYoutubeId = computed(() => {
  const url = trackForm.value.youtubeUrl;
  if (!url) return null;
  return url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;
});

onMounted(async () => {
  const cid = campaignStore.currentCampaignId;
  if (cid) {
    await playlistStore.fetchByCampaign(cid);
    creatingFolder.value.entityId = cid;
    await refreshFolders();
  }
});

async function refreshFolders() {
  const cid = campaignStore.currentCampaignId;
  if (cid) folders.value = await mediaStore.fetchAllFolder('Campaign', cid);
}

function selectAudioFile(fileId: string) {
  trackForm.value.mediaFileId = fileId;
  openAudioExplorer.value = false;
}

function sortedTracks(pl: PlaylistDto) {
  return [...pl.tracks].sort((a, b) => a.order - b.order);
}


function openCreatePlaylist() {
  editingPlaylist.value = null;
  playlistNameInput.value = '';
  showPlaylistDialog.value = true;
}

function openRename(pl: PlaylistDto) {
  editingPlaylist.value = pl;
  playlistNameInput.value = pl.name;
  showPlaylistDialog.value = true;
}

async function submitPlaylist() {
  const name = playlistNameInput.value.trim();
  if (!name) return;
  const cid = campaignStore.currentCampaignId;
  if (!cid) return;

  if (editingPlaylist.value) {
    await playlistStore.renamePlaylist(editingPlaylist.value.id, name);
  } else {
    const pl = await playlistStore.createPlaylist(cid, name);
    if (pl) expandedPlaylists.value.add(pl.id);
  }
  showPlaylistDialog.value = false;
}

async function onDeletePlaylist(id: string) {
  await playlistStore.deletePlaylist(id);
  expandedPlaylists.value.delete(id);
}

function openAddTrack(playlistId: string) {
  addingToPlaylistId.value = playlistId;
  trackForm.value = { title: '', sourceType: 'file', mediaFileId: undefined, youtubeUrl: undefined };
  showTrackDialog.value = true;
}

async function submitTrack() {
  const { title, sourceType, mediaFileId, youtubeUrl } = trackForm.value;
  await playlistStore.addTrack(addingToPlaylistId.value, { title, sourceType, mediaFileId, youtubeUrl });
  showTrackDialog.value = false;
}

async function onDeleteTrack(playlistId: string, trackId: string) {
  await playlistStore.deleteTrack(playlistId, trackId);
}

async function onPlay(pl: PlaylistDto, track: PlaylistTrackDto) {
  const cid = campaignStore.currentCampaignId;
  if (!cid) return;
  await playlistStore.broadcastPlay(cid, track.id, loopTrack.value, loopPlaylist.value);
}

async function onStop() {
  const cid = campaignStore.currentCampaignId;
  if (!cid) return;
  await playlistStore.broadcastStop(cid);
}
</script>

<style scoped lang="scss">
.playlist-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

/* ── Panel header ─────────────────────────────────────── */
.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.panel-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 14px;
  color: #EEF2FF;
}

/* ── Now playing ──────────────────────────────────────── */
.now-playing {
  background: rgba(34, 197, 94, 0.07);
  border-bottom: 1px solid rgba(34, 197, 94, 0.15);
  flex-shrink: 0;
}

.now-playing-bar {
  height: 2px;
  background: linear-gradient(90deg, #22C55E, #10B981);
}

.now-playing-content {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
}

.now-playing-text {
  flex: 1;
  min-width: 0;
}

.now-playing-label {
  font-size: 10px;
  color: rgba(34, 197, 94, 0.7);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.now-playing-title {
  font-size: 12px;
  font-weight: 500;
  color: #EEF2FF;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.now-playing-badges {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.pulse-icon {
  animation: pulse 1.8s ease-in-out infinite;
  flex-shrink: 0;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* ── Volume ───────────────────────────────────────────── */
.volume-section {
  padding: 10px 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}

.volume-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.volume-label {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.55);
  width: 52px;
  flex-shrink: 0;
}

.volume-slider { flex: 1; }

.volume-val {
  width: 34px;
  text-align: right;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.60);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

/* ── Playlists body ───────────────────────────────────── */
.playlists-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.playlist-item {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 8px;
  overflow: hidden;

  :deep(.q-expansion-item__container) {
    border-radius: 8px;
  }

  :deep(.q-item) {
    padding: 8px 10px;
    min-height: unset;
    color: #EEF2FF;
    transition: background 150ms;

    &:hover { background: rgba(255, 255, 255, 0.04); }
  }

  :deep(.q-item__section--avatar) {
    min-width: unset;
    padding-right: 0;
  }
}

.playlist-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}

.playlist-actions {
  display: flex;
  gap: 2px;
}

/* ── Tracks ───────────────────────────────────────────── */
.track-list {
  border-top: 1px solid rgba(167, 139, 250, 0.08);
  padding: 4px 0;
}

.track-empty {
  padding: 8px 14px;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.35);
  font-style: italic;
}

.track-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  transition: background 120ms;

  &:hover { background: rgba(255, 255, 255, 0.04); }

  &--active {
    background: rgba(34, 197, 94, 0.08);
    border-left: 2px solid #22C55E;
  }
}

.track-icon { flex-shrink: 0; }

.track-title {
  flex: 1;
  font-size: 12px;
  color: rgba(238, 242, 255, 0.80);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

/* ── Loop toggles ─────────────────────────────────────── */
.loop-row {
  display: flex;
  gap: 12px;
  padding: 6px 10px 8px;
  border-top: 1px solid rgba(167, 139, 250, 0.07);
}

.loop-toggle {
  display: flex;
  align-items: center;
  gap: 4px;
}

.loop-label {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.50);
}

/* ── Empty state ──────────────────────────────────────── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px 16px;
}

.empty-icon { color: rgba(165, 180, 252, 0.20); }

.empty-text {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.40);
}

.btn-create-first {
  background: rgba(99, 102, 241, 0.15) !important;
  border: 1px solid rgba(167, 139, 250, 0.25) !important;
  color: #A78BFA !important;
  border-radius: 8px !important;
  font-size: 12px !important;
}

/* ── Dialog DA-spec ───────────────────────────────────── */
.noc-dialog {
  width: 400px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.92);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;

  &--wide { width: 460px; }
}

.noc-dialog__bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.noc-dialog__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.noc-dialog__icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}

.noc-dialog__title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.noc-dialog__body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.noc-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

/* ── Dialog inputs ────────────────────────────────────── */
.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}

/* ── Dialog buttons ───────────────────────────────────── */
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  font-family: 'Inter', sans-serif;
  transition: color 150ms, background 150ms;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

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
