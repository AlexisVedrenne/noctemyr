import { watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { PlaylistStore } from 'src/stores/playlist';
import { useAmbientAudio } from 'src/composables/audio/useAmbientAudio';
import { usePlaylistAudio } from 'src/composables/audio/usePlaylistAudio';
import { useWeatherAudio } from 'src/composables/audio/useWeatherAudio';
import { useLocalAudioMix } from 'src/composables/audio/useLocalAudioMix';
import type { WeatherType } from 'src/pixi/weather/weatherTypes';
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

  // End of a track (never with "loop track": the audio loops itself). "Loop playlist" = the GM
  // plays the next one (after the last, the first); otherwise the music stops for everyone.
  async function onPlaylistTrackEnded() {
    const track = playlistStore.currentTrack;
    if (!track) return;
    if (!isMJ()) {
      // The GM's stop (or next track) follows; without a GM nothing would clear the player.
      if (!playlistStore.loopPlaylist) playlistStore.setStopped();
      return;
    }
    const cid = campaign.currentCampaignId;
    if (!cid) return;
    if (!playlistStore.loopPlaylist) { void playlistStore.broadcastStop(cid); return; }
    // After a reload the GM's playlists are not loaded until the panel opens.
    if (playlistStore.playlists.length === 0) await playlistStore.fetchByCampaign(cid);
    const next = playlistStore.neighbour(track.id, 1) ?? track;
    void playlistStore.broadcastPlay(cid, next.id, playlistStore.loopTrack, playlistStore.loopPlaylist);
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
