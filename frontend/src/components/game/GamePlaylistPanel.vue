<template>
  <div class="mp">
    <!-- Everyone: what plays, and this device's volumes -->
    <PlaylistNowPlaying :is-m-j="isMJ" />
    <PlaylistVolumeMixer :is-m-j="isMJ" />

    <!-- GM: playlists -->
    <template v-if="isMJ">
      <div class="mp-tools">
        <h3 class="mp-tools-title">{{ t('game.playlistPanel.listsTitle') }}</h3>
        <button type="button" class="mp-create" @click="openNameDialog(null)">
          <q-icon name="mdi-plus" size="18px" />{{ t('game.playlistPanel.btnNewList') }}
        </button>
      </div>

      <div v-if="playlistStore.loading && playlistStore.playlists.length === 0" class="mp-empty">
        <q-spinner color="primary" size="28px" />
      </div>
      <div v-else-if="playlistStore.playlists.length === 0" class="mp-empty">
        <q-icon name="mdi-playlist-music-outline" size="36px" class="mp-empty-icon" aria-hidden="true" />
        <p class="mp-empty-title">{{ t('game.playlistPanel.emptyTitle') }}</p>
        <p class="mp-empty-text">{{ t('game.playlistPanel.emptyText') }}</p>
      </div>

      <div v-else class="mp-lists">
        <section v-for="pl in sortedPlaylists" :key="pl.id" class="mp-list" :class="{ 'mp-list--playing': playingListId === pl.id }">
          <div class="mp-list-head">
            <button type="button" class="mp-list-toggle" :aria-expanded="isOpen(pl.id)" @click="toggle(pl.id)">
              <q-icon name="mdi-chevron-down" size="18px" class="mp-chevron" :class="{ 'mp-chevron--open': isOpen(pl.id) }" />
              <span class="mp-list-name">{{ pl.name }}</span>
              <span class="mp-count">{{ pl.tracks.length }}</span>
            </button>
            <div class="mp-acts">
              <button type="button" class="mp-act" :disabled="pl.tracks.length === 0" :aria-label="t('game.playlistPanel.playListName', { name: pl.name })" @click="onPlayList(pl)">
                <q-icon name="mdi-play-circle-outline" size="18px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.playList') }}</q-tooltip>
              </button>
              <button type="button" class="mp-act" :aria-label="t('game.playlistPanel.addTrackName', { name: pl.name })" @click="openTrackDialog(pl.id, null)">
                <q-icon name="mdi-music-note-plus" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.tooltipAddTrack') }}</q-tooltip>
              </button>
              <button type="button" class="mp-act" :aria-label="t('game.playlistPanel.renameName', { name: pl.name })" @click="openNameDialog(pl)">
                <q-icon name="mdi-pencil-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.tooltipRename') }}</q-tooltip>
              </button>
              <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.playlistPanel.deleteName', { name: pl.name })" @click="onDeletePlaylist(pl)">
                <q-icon name="mdi-delete-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
              </button>
            </div>
          </div>

          <template v-if="isOpen(pl.id)">
            <div v-if="pl.tracks.length === 0" class="mp-no-track">
              {{ t('game.playlistPanel.trackEmpty') }}
              <button type="button" class="mp-text-btn" @click="openTrackDialog(pl.id, null)">
                <q-icon name="mdi-plus" size="14px" />{{ t('game.playlistPanel.tooltipAddTrack') }}
              </button>
            </div>
            <ol v-else class="mp-tracks">
              <li
                v-for="(track, idx) in sortedTracks(pl)"
                :key="track.id"
                class="mp-track"
                :class="{
                  'mp-track--current': isCurrent(track),
                  'mp-track--dragging': drag?.trackId === track.id,
                  'mp-track--over-before': dropTarget?.trackId === track.id && dropTarget.before,
                  'mp-track--over-after': dropTarget?.trackId === track.id && !dropTarget.before,
                }"
                draggable="true"
                @dragstart="onDragStart($event, pl.id, track.id)"
                @dragover="onDragOver($event, pl.id, track.id)"
                @dragleave="onDragLeave(track.id)"
                @drop="onDrop($event, pl.id, idx)"
                @dragend="onDragEnd"
              >
                <q-icon name="mdi-drag-vertical" size="16px" class="mp-grip" aria-hidden="true" />
                <!-- Click = play for everyone; Alt + arrows = move -->
                <button
                  type="button"
                  class="mp-track-main"
                  :aria-label="t('game.playlistPanel.playName', { name: trackTitle(track) })"
                  :aria-current="isCurrent(track) ? 'true' : undefined"
                  :aria-keyshortcuts="'Alt+ArrowUp Alt+ArrowDown'"
                  @click="onPlay(track)"
                  @keydown.alt.up.prevent="move(pl.id, track.id, idx - 1)"
                  @keydown.alt.down.prevent="move(pl.id, track.id, idx + 1)"
                >
                  <span class="mp-src" :class="{ 'mp-src--yt': track.sourceType === 'youtube' }">
                    <q-icon :name="isCurrent(track) ? 'mdi-volume-high' : track.sourceType === 'youtube' ? 'mdi-youtube' : 'mdi-music-note'" size="15px" class="mp-src-icon" />
                    <q-icon name="mdi-play" size="16px" class="mp-src-play" />
                  </span>
                  <span class="mp-track-title">{{ trackTitle(track) }}</span>
                  <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 4]" :delay="500">{{ t('game.playlistPanel.playAlone') }}</q-tooltip>
                </button>
                <div class="mp-acts mp-acts--track">
                  <button type="button" class="mp-act" :aria-label="t('game.playlistPanel.editTrackName', { name: trackTitle(track) })" @click="openTrackDialog(pl.id, track)">
                    <q-icon name="mdi-pencil-outline" size="16px" />
                    <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
                  </button>
                  <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.playlistPanel.deleteTrackName', { name: trackTitle(track) })" @click="onDeleteTrack(pl, track)">
                    <q-icon name="mdi-delete-outline" size="16px" />
                    <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
                  </button>
                </div>
              </li>
            </ol>
          </template>
        </section>
        <p v-if="playlistStore.playlists.some((p) => p.tracks.length > 1)" class="mp-hint">{{ t('game.playlistPanel.reorderHint') }}</p>
      </div>

      <PlaylistNameDialog v-model="nameDialogOpen" :playlist="editingPlaylist" />
      <PlaylistTrackDialog v-model="trackDialogOpen" :playlist-id="trackPlaylistId" :track="editingTrack" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import type { PlaylistDto, PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import { useCollapsedFolders } from 'src/composables/useCollapsedFolders';
import PlaylistNowPlaying from './playlist/PlaylistNowPlaying.vue';
import PlaylistVolumeMixer from './playlist/PlaylistVolumeMixer.vue';
import PlaylistNameDialog from './playlist/PlaylistNameDialog.vue';
import PlaylistTrackDialog from './playlist/PlaylistTrackDialog.vue';

/** Music: player and local volumes for everyone, playlists for the GM. */
const props = defineProps<{ isMJ: boolean }>();

const { t } = useI18n();
const $q = useQuasar();
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();

onMounted(async () => {
  // Players only see the track being played (realtime): no playlist list to load.
  const cid = campaignStore.currentCampaignId;
  if (cid && props.isMJ) await playlistStore.fetchByCampaign(cid);
});

const sortedPlaylists = computed(() => [...playlistStore.playlists].sort((a, b) => a.name.localeCompare(b.name)));
const sortedTracks = (pl: PlaylistDto) => [...pl.tracks].sort((a, b) => a.order - b.order);
const trackTitle = (track: PlaylistTrackDto) => track.title || t('game.playlistPanel.noTrackTitle');
const isCurrent = (track: PlaylistTrackDto) => playlistStore.isPlaying && playlistStore.currentTrack?.id === track.id;
const playingListId = computed(() => {
  const cur = playlistStore.isPlaying ? playlistStore.currentTrack : null;
  return cur ? playlistStore.playlistOf(cur.id)?.id ?? null : null;
});

// Closed playlists, remembered on this device (per campaign); a new one is open.
const { collapsed, prune } = useCollapsedFolders(() => campaignStore.currentCampaignId, 'playlist');
watch(() => playlistStore.playlists.map((p) => p.id), (ids) => { if (ids.length) prune(ids); });
const isOpen = (id: string) => !collapsed.value.has(id);
function toggle(id: string) {
  const next = new Set(collapsed.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  collapsed.value = next;
}

// ── Play ──
/** This track alone (the list does not follow; "Play the list through" turns it back on). */
async function onPlay(track: PlaylistTrackDto) {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.broadcastPlay(cid, track.id, playlistStore.loopTrack, false);
}
/** First track, the next ones following (loop playlist on). */
async function onPlayList(pl: PlaylistDto) {
  const cid = campaignStore.currentCampaignId;
  const first = sortedTracks(pl)[0];
  if (cid && first) await playlistStore.broadcastPlay(cid, first.id, playlistStore.loopTrack, true);
}

// ── Dialogs ──
const nameDialogOpen = ref(false);
const editingPlaylist = ref<PlaylistDto | null>(null);
function openNameDialog(pl: PlaylistDto | null) {
  editingPlaylist.value = pl;
  nameDialogOpen.value = true;
}
const trackDialogOpen = ref(false);
const trackPlaylistId = ref('');
const editingTrack = ref<PlaylistTrackDto | null>(null);
function openTrackDialog(playlistId: string, track: PlaylistTrackDto | null) {
  trackPlaylistId.value = playlistId;
  editingTrack.value = track;
  trackDialogOpen.value = true;
}

function onDeletePlaylist(pl: PlaylistDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.playlistPanel.deleteConfirmTitle'),
      message: t('game.playlistPanel.deleteConfirmMsg', { name: pl.name, count: pl.tracks.length }),
      confirmLabel: t('game.playlistPanel.deleteConfirmBtn'),
    },
  }).onOk(() => { void playlistStore.deletePlaylist(pl.id); });
}

function onDeleteTrack(pl: PlaylistDto, track: PlaylistTrackDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.playlistPanel.deleteTrackDialog.title'),
      message: t('game.playlistPanel.deleteTrackDialog.msg', { name: trackTitle(track), playlist: pl.name }),
      confirmLabel: t('game.playlistPanel.deleteTrackDialog.confirmBtn'),
    },
  }).onOk(() => { void playlistStore.deleteTrack(pl.id, track.id); });
}

// ── Reorder: drag a track within its playlist, or Alt + arrows ──
function move(playlistId: string, trackId: string, toIndex: number) {
  void playlistStore.moveTrack(playlistId, trackId, toIndex);
}
const drag = ref<{ playlistId: string; trackId: string } | null>(null);
const dropTarget = ref<{ trackId: string; before: boolean } | null>(null);
function onDragStart(e: DragEvent, playlistId: string, trackId: string) {
  drag.value = { playlistId, trackId };
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', trackId);
  }
}
function onDragOver(e: DragEvent, playlistId: string, trackId: string) {
  if (!drag.value || drag.value.playlistId !== playlistId) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const el = e.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  dropTarget.value = trackId === drag.value.trackId ? null : { trackId, before: e.clientY < rect.top + rect.height / 2 };
}
function onDragLeave(trackId: string) {
  if (dropTarget.value?.trackId === trackId) dropTarget.value = null;
}
function onDrop(e: DragEvent, playlistId: string, idx: number) {
  e.preventDefault();
  const d = drag.value;
  const target = dropTarget.value;
  onDragEnd();
  if (!d || !target || d.playlistId !== playlistId) return;
  const pl = playlistStore.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  const from = sortedTracks(pl).findIndex((tr) => tr.id === d.trackId);
  // Index once the dragged track is taken out of the list.
  let to = target.before ? idx : idx + 1;
  if (from < to) to -= 1;
  move(playlistId, d.trackId, to);
}
function onDragEnd() {
  drag.value = null;
  dropTarget.value = null;
}
</script>

<style scoped>
.mp {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
  padding-bottom: 12px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}

.mp-tools { display: flex; align-items: center; gap: 8px; padding: 14px 12px 8px; }
.mp-tools-title { flex: 1; margin: 0; font-family: var(--font-display); font-size: 1.05rem; font-weight: 400; line-height: 1.3; color: var(--ink); }
.mp-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.mp-create:hover { background: var(--gold-hover); }
.mp-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.mp-create:focus-visible { outline: none; box-shadow: var(--sg-focus); }

.mp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 28px 20px; text-align: center; }
.mp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.mp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.mp-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }

.mp-lists { padding: 0 10px; display: flex; flex-direction: column; gap: 8px; }
.mp-list { border: 1px solid var(--line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.45); }
.mp-list--playing { border-color: var(--gold-line); }
.mp-list-head { position: relative; display: flex; align-items: center; }
.mp-list-toggle {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.mp-list-toggle:hover { background: rgba(255, 255, 255, 0.03); }
.mp-list-toggle:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 4px; }
.mp-chevron { color: var(--ink-muted); transform: rotate(-90deg); transition: transform var(--sg-quick) var(--sg-ease); }
.mp-chevron--open { transform: none; }
.mp-list-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-display); font-size: 0.95rem; }
.mp-count { min-width: 20px; padding: 0 6px; border-radius: 10px; background: var(--night-2); color: var(--ink-muted); font-size: 0.6875rem; text-align: center; }

/* Actions: on hover / keyboard focus */
.mp-acts {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 4px;
  background: var(--night-1);
  box-shadow: -12px 0 12px var(--night-1);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--sg-quick) var(--sg-ease);
}
.mp-list-head:hover .mp-acts, .mp-list-head:focus-within .mp-acts,
.mp-track:hover .mp-acts, .mp-track:focus-within .mp-acts { opacity: 1; pointer-events: auto; }
.mp-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.mp-act:hover:not(:disabled) { color: var(--ink); background: var(--night-2); }
.mp-act:disabled { opacity: 0.4; cursor: default; }
.mp-act--danger:hover:not(:disabled) { color: var(--danger); }
.mp-act:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }

.mp-no-track { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px 10px; border-top: 1px solid var(--line-soft); color: var(--ink-muted); font-size: 0.75rem; }
.mp-text-btn { display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px; border: 0; background: none; color: var(--gold); font: inherit; cursor: pointer; }
.mp-text-btn:hover { color: var(--gold-hover); }

.mp-tracks { list-style: none; margin: 0; padding: 4px 0; border-top: 1px solid var(--line-soft); }
.mp-track { position: relative; display: flex; align-items: center; padding-left: 2px; }
.mp-track:hover { background: rgba(255, 255, 255, 0.03); }
.mp-track--current { background: rgba(253, 200, 0, 0.06); box-shadow: inset 2px 0 0 var(--gold); }
.mp-track--dragging { opacity: 0.45; }
.mp-track--over-before { box-shadow: inset 0 2px 0 var(--gold); }
.mp-track--over-after { box-shadow: inset 0 -2px 0 var(--gold); }
.mp-grip { color: var(--ink-muted); opacity: 0.5; cursor: grab; flex-shrink: 0; }
.mp-track:hover .mp-grip { opacity: 1; }
.mp-track-main {
  flex: 1;
  min-width: 0;
  min-height: 36px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 4px 2px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.mp-track-main:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 4px; }
.mp-src { width: 24px; height: 24px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; background: #04080F; border: 1px solid var(--line-soft); color: var(--gold); }
.mp-src--yt { color: #F87171; }
.mp-track--current .mp-src { border-color: var(--gold); color: var(--gold); }
/* Hover / focus: the source icon becomes "play" */
.mp-src-play { display: none; }
.mp-track-main:hover .mp-src, .mp-track-main:focus-visible .mp-src { border-color: var(--gold); background: var(--gold); color: #111827; }
.mp-track-main:hover .mp-src-icon, .mp-track-main:focus-visible .mp-src-icon { display: none; }
.mp-track-main:hover .mp-src-play, .mp-track-main:focus-visible .mp-src-play { display: inline-flex; }
.mp-track-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mp-track--current .mp-track-title { color: var(--gold); }

.mp-hint { margin: 2px 2px 0; color: var(--ink-muted); font-size: 0.6875rem; }
</style>
