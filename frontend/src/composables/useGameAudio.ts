import { watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { PlaylistStore } from 'src/stores/playlist';
import { useAmbientAudio } from 'src/composables/useAmbientAudio';
import { usePlaylistAudio } from 'src/composables/usePlaylistAudio';
import { useWeatherAudio } from 'src/composables/useWeatherAudio';
import { useLocalAudioMix } from 'src/composables/useLocalAudioMix';
import type { WeatherType } from 'src/pixi/WeatherLayer';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

/**
 * Game page audio: stage ambience, weather loop + thunder, MJ playlist (broadcast play/stop,
 * auto-advance) and the local volume mix.
 *
 * ⚠️ Watchers are on primitives on purpose (see CLAUDE.md « Piège watches audio »): never
 * watch `map.currentStage` as a whole, every StageUpdated replaces it and would cut the audio.
 * Registers the PlaylistPlay / PlaylistStop realtime handlers: call it during setup at the
 * same position as before.
 */
export function useGameAudio(isMJ: () => boolean) {
  const campaign = CampaignStore();
  const map = MapStore();
  const playlistStore = PlaylistStore();

  // Ambient audio
  const { playStage: playAmbientStage, stopAll: stopAmbientAudio, setVolume: setAmbientVolume } = useAmbientAudio();
  const { play: playPlaylistTrack, stop: stopPlaylistAudio, setLoop: setPlaylistLoop, setVolume: setPlaylistVolume } = usePlaylistAudio();
  const { play: playWeather, stopAll: stopWeatherAudio, setVolume: setWeatherVolume, playThunder } = useWeatherAudio();
  const { musicVolume, ambientVolume: localAmbientVolume, weatherVolume: localWeatherVolume } = useLocalAudioMix();

  // Watch on audio source fields (not the full object) — avoids restarting audio on every
  // StageUpdated (day/night, fog, grid…). Fires only when the stage changes or its audio source changes.
  watch(
    () => [
      map.currentStage?.id ?? null,
      map.currentStage?.ambientAudioFileId ?? null,
      map.currentStage?.ambientAudioYoutubeUrl ?? null,
    ] as const,
    ([id]) => {
      const stage = map.currentStage;
      if (id && stage) playAmbientStage(stage);
      else stopAmbientAudio();
    },
  );

  // Weather restart on stage switch (weatherType watcher below handles mid-stage changes).
  watch(
    () => map.currentStage?.id,
    (id) => {
      const stage = map.currentStage;
      if (id && stage) {
        playWeather(
          (stage.weatherType ?? 'none') as WeatherType,
          stage.weatherSoundEnabled ?? true,
          stage.weatherSoundVolume ?? 0.5,
          localWeatherVolume.value,
        );
      } else {
        stopWeatherAudio();
      }
    },
  );
  watch(localAmbientVolume, (v) => setAmbientVolume(v), { immediate: true });
  watch(musicVolume, (v) => setPlaylistVolume(v), { immediate: true });
  watch(localWeatherVolume, (v) => {
    const stage = map.currentStage;
    if (stage) setWeatherVolume(stage.weatherSoundVolume ?? 0.5, v);
  }, { immediate: true });

  // patchStageWeather mutes the stage in-place → currentStage reference unchanged → must
  // watch weatherType as a primitive to catch quick-panel changes without a full fetchAll
  watch(
    () => map.currentStage?.weatherType,
    () => {
      const stage = map.currentStage;
      if (!stage) return;
      playWeather(
        (stage.weatherType ?? 'none') as WeatherType,
        stage.weatherSoundEnabled ?? true,
        stage.weatherSoundVolume ?? 0.5,
        localWeatherVolume.value,
      );
    },
  );

  function onThunder(): void {
    const stage = map.currentStage;
    if (!stage?.weatherSoundEnabled) return;
    playThunder(stage.weatherSoundVolume ?? 0.5, localWeatherVolume.value);
  }

  // Playlist auto-advance (MJ only): when track ends with loopPlaylist, broadcast next
  async function onPlaylistTrackEnded() {
    if (!isMJ() || !playlistStore.loopPlaylist || !playlistStore.currentTrack) return;
    const track = playlistStore.currentTrack;
    // After a reload the GM's playlists are not loaded until the panel opens.
    if (playlistStore.playlists.length === 0 && campaign.currentCampaignId) await playlistStore.fetchByCampaign(campaign.currentCampaignId);
    const pl = playlistStore.playlists
      .find((p) => p.tracks.some((t) => t.id === track.id));
    if (!pl) return;
    const sorted = [...pl.tracks].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((t) => t.id === track.id);
    const next = sorted[(idx + 1) % sorted.length];
    if (next && campaign.currentCampaignId) {
      void playlistStore.broadcastPlay(
        campaign.currentCampaignId,
        next.id,
        playlistStore.loopTrack,
        playlistStore.loopPlaylist,
      );
    }
  }

  // PlaylistPlay / PlaylistStop SignalR
  realtime.setHandlers({
    onPlaylistPlay: (_cid, track, loopTrack, loopPlaylist) => {
      playlistStore.setPlaying(track, loopTrack, loopPlaylist);
      playPlaylistTrack(track, musicVolume.value, loopTrack, () => { void onPlaylistTrackEnded(); });
    },
    onPlaylistLoopsChanged: (_cid, loopTrack, loopPlaylist) => {
      playlistStore.setLoopFlags(loopTrack, loopPlaylist);
      setPlaylistLoop(loopTrack);
    },
    onPlaylistStop: () => {
      playlistStore.setStopped();
      stopPlaylistAudio();
    },
  });

  /** Initial audio of the stage shown when the page opens (ambience + weather loop). */
  function startStageAudio(stage: MapStageDto) {
    playAmbientStage(stage);
    playWeather(
      (stage.weatherType ?? 'none') as WeatherType,
      stage.weatherSoundEnabled ?? true,
      stage.weatherSoundVolume ?? 0.5,
      localWeatherVolume.value,
    );
  }

  /** Music already playing when the page opens (or reloads): resume it where the others are. */
  async function resumePlaylist(campaignId: string) {
    const now = await playlistStore.fetchNowPlaying(campaignId);
    if (now) playPlaylistTrack(now.track, musicVolume.value, now.loopTrack, () => { void onPlaylistTrackEnded(); }, now.elapsedSeconds);
  }

  /** Stop every audio layer of the game page (on unmount). */
  function stopAllAudio() {
    stopAmbientAudio();
    stopPlaylistAudio();
    stopWeatherAudio();
  }

  return { onThunder, startStageAudio, resumePlaylist, stopAllAudio };
}
