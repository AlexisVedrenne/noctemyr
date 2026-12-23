<template>
  <section class="np" :class="{ 'np--on': playing }" :aria-label="t('game.playlistPanel.playerAria')">
    <div class="np-main">
      <span class="np-eq" :class="{ 'np-eq--still': !playing || reduced }" aria-hidden="true"><i /><i /><i /></span>
      <div class="np-text">
        <span class="np-label">{{ playing ? t('game.playlistPanel.nowPlayingLabel') : t('game.playlistPanel.silenceLabel') }}</span>
        <span class="np-title">
          {{ playing ? (track?.title || t('game.playlistPanel.noTrackTitle')) : (isMJ ? t('game.playlistPanel.silenceGm') : t('game.playlistPanel.silencePlayer')) }}
        </span>
        <span v-if="playing && track" class="np-sub">
          <q-icon :name="track.sourceType === 'youtube' ? 'mdi-youtube' : 'mdi-music-note'" size="13px" />
          {{ playlistName || (track.sourceType === 'youtube' ? t('game.playlistPanel.sourceYoutube') : t('game.playlistPanel.sourceFile')) }}
        </span>
      </div>
    </div>

    <!-- GM: previous / stop / next and the loops; players see the loops -->
    <div v-if="isMJ" class="np-controls">
      <button type="button" class="np-btn" :disabled="!playing || !canSkip" :aria-label="t('game.playlistPanel.previous')" @click="skip(-1)">
        <q-icon name="mdi-skip-previous" size="20px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.previous') }}</q-tooltip>
      </button>
      <button type="button" class="np-btn np-btn--stop" :disabled="!playing" :aria-label="t('game.playlistPanel.tooltipStop')" @click="onStop">
        <q-icon name="mdi-stop" size="20px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.tooltipStop') }}</q-tooltip>
      </button>
      <button type="button" class="np-btn" :disabled="!playing || !canSkip" :aria-label="t('game.playlistPanel.next')" @click="skip(1)">
        <q-icon name="mdi-skip-next" size="20px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.next') }}</q-tooltip>
      </button>
      <span class="np-sep" />
      <button
        type="button"
        class="np-btn np-loop"
        :class="{ 'np-loop--on': playlistStore.loopTrack }"
        :aria-pressed="playlistStore.loopTrack"
        :aria-label="t('game.playlistPanel.loopTrack')"
        @click="setLoops(!playlistStore.loopTrack, playlistStore.loopPlaylist)"
      >
        <q-icon name="mdi-repeat-once" size="18px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.loopTrackHint') }}</q-tooltip>
      </button>
      <button
        type="button"
        class="np-btn np-loop"
        :class="{ 'np-loop--on': playlistStore.loopPlaylist }"
        :aria-pressed="playlistStore.loopPlaylist"
        :aria-label="t('game.playlistPanel.loopPlaylist')"
        @click="setLoops(playlistStore.loopTrack, !playlistStore.loopPlaylist)"
      >
        <q-icon name="mdi-repeat" size="18px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.playlistPanel.loopPlaylistHint') }}</q-tooltip>
      </button>
    </div>
    <div v-else-if="playing && (playlistStore.loopTrack || playlistStore.loopPlaylist)" class="np-tags">
      <span v-if="playlistStore.loopTrack" class="np-tag"><q-icon name="mdi-repeat-once" size="13px" />{{ t('game.playlistPanel.loopTrackBadge') }}</span>
      <span v-if="playlistStore.loopPlaylist" class="np-tag"><q-icon name="mdi-repeat" size="13px" />{{ t('game.playlistPanel.loopPlaylistBadge') }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

/** Player card: track played for everyone; the GM skips, stops and sets the loops. */
const props = defineProps<{ isMJ: boolean }>();
const { t } = useI18n();
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const { reduced } = useReducedMotion();

const track = computed(() => playlistStore.currentTrack);
const playing = computed(() => playlistStore.isPlaying && !!track.value);
const playlistName = computed(() => (props.isMJ && track.value ? playlistStore.playlistOf(track.value.id)?.name ?? '' : ''));
const canSkip = computed(() => !!track.value && !!playlistStore.neighbour(track.value.id, 1));

async function onStop() {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.broadcastStop(cid);
}

async function skip(delta: 1 | -1) {
  const cid = campaignStore.currentCampaignId;
  const next = track.value ? playlistStore.neighbour(track.value.id, delta) : null;
  if (cid && next) await playlistStore.broadcastPlay(cid, next.id, playlistStore.loopTrack, playlistStore.loopPlaylist);
}

// Loops live with the playback (store): changed while a track plays, they reach everyone at once.
async function setLoops(loopTrack: boolean, loopPlaylist: boolean) {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.setLoops(cid, loopTrack, loopPlaylist);
}
</script>

<style scoped>
.np {
  margin: 10px 10px 0;
  padding: 12px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.np--on { border-color: var(--gold-line); }
.np-main { display: flex; align-items: center; gap: 12px; }
.np-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.np-label { font-size: 0.6875rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
.np--on .np-label { color: var(--gold); }
.np-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-display); font-size: 1.05rem; color: var(--ink); }
.np:not(.np--on) .np-title { font-family: var(--font-mono); font-size: 0.8125rem; color: var(--ink-muted); white-space: normal; }
.np-sub { display: inline-flex; align-items: center; gap: 4px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; color: var(--ink-muted); }

/* Three bars that move while music plays (still when stopped or with reduced motion) */
.np-eq {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3px;
  padding-bottom: 9px;
  border-radius: 50%;
  border: 2px solid var(--line-soft);
  background: #04080F;
}
.np--on .np-eq { border-color: var(--gold); }
.np-eq i {
  display: block;
  width: 4px;
  height: 16px;
  border-radius: 1px;
  background: var(--gold);
  transform-origin: bottom;
  animation: np-bar 1.1s ease-in-out infinite;
}
.np-eq i:nth-child(2) { animation-delay: -0.4s; }
.np-eq i:nth-child(3) { animation-delay: -0.75s; }
.np-eq--still i { animation: none; transform: scaleY(0.35); }
.np:not(.np--on) .np-eq i { background: var(--ink-muted); opacity: 0.5; }
@keyframes np-bar {
  0%, 100% { transform: scaleY(0.3); }
  50% { transform: scaleY(1); }
}

.np-controls { display: flex; align-items: center; gap: 4px; }
.np-sep { flex: 1; }
.np-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.np-btn:hover:not(:disabled) { border-color: var(--gold); }
.np-btn:disabled { opacity: 0.4; cursor: default; }
.np-btn:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.np-btn--stop:hover:not(:disabled) { color: var(--danger); border-color: var(--danger); }
.np-loop { color: var(--ink-muted); }
.np-loop--on { color: #111827; background: var(--gold); border-color: var(--gold); }
.np-loop--on:hover:not(:disabled) { background: var(--gold-hover); }

.np-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.np-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--gold-line);
  border-radius: 10px;
  color: var(--gold);
  font-size: 0.6875rem;
  line-height: 20px;
}
</style>
