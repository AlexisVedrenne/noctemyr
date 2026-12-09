<template>
  <div class="playlist-panel">
    <!-- GM: new playlist (the panel title already says "Playlist") -->
    <div v-if="isMJ" class="panel-header">
      <q-btn
        dense flat no-caps size="sm"
        icon="mdi-plus" color="primary"
        :label="$t('game.playlistPanel.tooltipNew')"
        @click="openNameDialog(null)"
      />
    </div>

    <!-- Lecture en cours + volume local (tout le monde) -->
    <PlaylistNowPlaying :is-m-j="isMJ" />
    <PlaylistVolumeMixer />

    <!-- Liste playlists (MJ seulement) -->
    <template v-if="isMJ">
      <div v-if="playlistStore.playlists.length === 0 && !playlistStore.loading" class="empty-state">
        <q-icon name="mdi-playlist-music-outline" size="40px" class="empty-icon" />
        <div class="empty-text">{{ $t('game.playlistPanel.emptyText') }}</div>
        <q-btn no-caps unelevated icon="mdi-plus" :label="$t('game.playlistPanel.createFirstBtn')" class="btn-create-first" @click="openNameDialog(null)" />
      </div>

      <div v-else class="playlists-body">
        <q-expansion-item
          v-for="pl in playlistStore.playlists"
          :key="pl.id"
          class="playlist-item"
          hide-expand-icon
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
              <q-btn flat round dense size="sm" icon="mdi-pencil-outline" color="blue-grey-3" :aria-label="$t('game.playlistPanel.renameName', { name: pl.name })" @click="openNameDialog(pl)">
                <q-tooltip>{{ $t('game.playlistPanel.tooltipRename') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="sm" icon="mdi-delete-outline" color="red-4" :aria-label="$t('game.playlistPanel.deleteName', { name: pl.name })" @click="onDeletePlaylist(pl)">
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="sm" icon="mdi-plus" color="primary" :aria-label="$t('game.playlistPanel.addTrackName', { name: pl.name })" @click="openAddTrack(pl.id)">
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
              <span class="track-title">{{ trackTitle(track) }}</span>

              <div class="track-actions">
                <q-btn flat round dense size="sm" icon="mdi-play" color="green-4" :aria-label="$t('game.playlistPanel.playName', { name: trackTitle(track) })" @click="onPlay(track)">
                  <q-tooltip>{{ $t('game.playlistPanel.tooltipPlay') }}</q-tooltip>
                </q-btn>
                <q-btn flat round dense size="sm" icon="mdi-delete-outline" color="red-4" :aria-label="$t('game.playlistPanel.deleteTrackName', { name: trackTitle(track) })" @click="onDeleteTrack(pl, track)">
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

      <PlaylistNameDialog v-model="nameDialogOpen" :playlist="editingPlaylist" @created="(pl) => expandedPlaylists.add(pl.id)" />
      <PlaylistTrackDialog v-model="trackDialogOpen" :playlist-id="addingToPlaylistId" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { Dialog } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import type { PlaylistDto, PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import PlaylistNowPlaying from './playlist/PlaylistNowPlaying.vue';
import PlaylistVolumeMixer from './playlist/PlaylistVolumeMixer.vue';
import PlaylistNameDialog from './playlist/PlaylistNameDialog.vue';
import PlaylistTrackDialog from './playlist/PlaylistTrackDialog.vue';

/** Music: now playing and local volumes for everyone, playlist management for the GM. */
const props = defineProps<{ isMJ: boolean }>();

const { t } = useI18n();
const $t = t;
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();

const expandedPlaylists = ref<Set<string>>(new Set());
// Loops live with the playback (store): kept between panel openings; changed while a track
// plays, they reach everyone at once.
const loopTrack = computed({
  get: () => playlistStore.loopTrack,
  set: (v: boolean) => { void setLoops(v, playlistStore.loopPlaylist); },
});
const loopPlaylist = computed({
  get: () => playlistStore.loopPlaylist,
  set: (v: boolean) => { void setLoops(playlistStore.loopTrack, v); },
});
async function setLoops(track: boolean, list: boolean) {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.setLoops(cid, track, list);
}

function trackTitle(track: PlaylistTrackDto): string {
  return track.title || t('game.playlistPanel.noTrackTitle');
}

const nameDialogOpen = ref(false);
const editingPlaylist = ref<PlaylistDto | null>(null);
const trackDialogOpen = ref(false);
const addingToPlaylistId = ref('');

onMounted(async () => {
  // Players only see the track being played (realtime): no playlist list to load.
  const cid = campaignStore.currentCampaignId;
  if (cid && props.isMJ) await playlistStore.fetchByCampaign(cid);
});

function sortedTracks(pl: PlaylistDto) {
  return [...pl.tracks].sort((a, b) => a.order - b.order);
}

function openNameDialog(pl: PlaylistDto | null) {
  editingPlaylist.value = pl;
  nameDialogOpen.value = true;
}

function openAddTrack(playlistId: string) {
  addingToPlaylistId.value = playlistId;
  trackDialogOpen.value = true;
}

function onDeletePlaylist(pl: PlaylistDto) {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.playlistPanel.deleteConfirmTitle'),
      message: t('game.playlistPanel.deleteConfirmMsg', { name: pl.name, count: pl.tracks.length }),
      confirmLabel: t('game.playlistPanel.deleteConfirmBtn'),
    },
  }).onOk(() => {
    void playlistStore.deletePlaylist(pl.id).then(() => { expandedPlaylists.value.delete(pl.id); });
  });
}

function onDeleteTrack(pl: PlaylistDto, track: PlaylistTrackDto) {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.playlistPanel.deleteTrackDialog.title'),
      message: t('game.playlistPanel.deleteTrackDialog.msg', { name: trackTitle(track), playlist: pl.name }),
      confirmLabel: t('game.playlistPanel.deleteTrackDialog.confirmBtn'),
    },
  }).onOk(() => { void playlistStore.deleteTrack(pl.id, track.id); });
}

async function onPlay(track: PlaylistTrackDto) {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.broadcastPlay(cid, track.id, playlistStore.loopTrack, playlistStore.loopPlaylist);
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
</style>
