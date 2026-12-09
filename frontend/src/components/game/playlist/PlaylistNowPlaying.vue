<template>
  <div v-if="playlistStore.isPlaying && playlistStore.currentTrack" class="now-playing">
    <div class="now-playing-bar" />
    <div class="now-playing-content">
      <q-icon name="mdi-music-note" size="14px" color="green-4" class="pulse-icon" />
      <div class="now-playing-text">
        <div class="now-playing-label">{{ t('game.playlistPanel.nowPlayingLabel') }}</div>
        <div class="now-playing-title">{{ playlistStore.currentTrack.title || t('game.playlistPanel.noTrackTitle') }}</div>
      </div>
      <div class="now-playing-badges">
        <q-badge v-if="playlistStore.loopTrack" color="indigo-6" :label="t('game.playlistPanel.loopTrackBadge')" />
        <q-badge v-if="playlistStore.loopPlaylist" color="purple-6" :label="t('game.playlistPanel.loopPlaylistBadge')" />
      </div>
      <q-btn v-if="isMJ" flat round dense size="sm" icon="mdi-stop" color="red-4" :aria-label="t('game.playlistPanel.tooltipStop')" @click="onStop">
        <q-tooltip>{{ t('game.playlistPanel.tooltipStop') }}</q-tooltip>
      </q-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';

/** Track being played for everyone; the GM can stop it. */
defineProps<{ isMJ: boolean }>();
const { t } = useI18n();
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();

async function onStop() {
  const cid = campaignStore.currentCampaignId;
  if (cid) await playlistStore.broadcastStop(cid);
}
</script>

<style scoped lang="scss">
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
</style>
