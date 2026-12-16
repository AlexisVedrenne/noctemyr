import { defineStore } from 'pinia';
import type { NowPlayingDto, PlaylistDto, PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

const baseUrl = 'playlist';

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    notify.errorNotify(msg ?? t('errors.http', { status: error.response?.status ?? '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  }
}

export const PlaylistStore = defineStore('playlist', {
  state: () => ({
    playlists: [] as PlaylistDto[],
    loading: false,
    // Playback state (ephemeral, driven by MJ via SignalR)
    currentTrack: null as PlaylistTrackDto | null,
    loopTrack: false,
    loopPlaylist: false,
    isPlaying: false,
  }),

  actions: {
    async fetchByCampaign(campaignId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/campaign/${campaignId}`);
        this.playlists = data as PlaylistDto[];
      } catch (e) {
        handleApiError(e);
      } finally {
        this.loading = false;
      }
    },

    // create / rename / addTrack / updateTrack throw on failure: the dialog shows the error
    // and keeps what was entered.
    async createPlaylist(campaignId: string, name: string) {
      const { data } = await api.post(`${baseUrl}/campaign/${campaignId}`, { name });
      if (data?.dto) this.playlists.push(data.dto as PlaylistDto);
      return data?.dto as PlaylistDto;
    },

    async renamePlaylist(id: string, name: string) {
      const { data } = await api.put(`${baseUrl}/${id}`, { name });
      if (data?.dto) this.replacePlaylist(data.dto as PlaylistDto);
    },

    async deletePlaylist(id: string) {
      try {
        await api.delete(`${baseUrl}/${id}`);
        this.playlists = this.playlists.filter((p) => p.id !== id);
      } catch (e) { handleApiError(e); }
    },

    async addTrack(playlistId: string, track: Omit<PlaylistTrackDto, 'id' | 'playlistId' | 'order'>) {
      const { data } = await api.post(`${baseUrl}/${playlistId}/tracks`, track);
      if (data?.dto) {
        const pl = this.playlists.find((p) => p.id === playlistId);
        if (pl) pl.tracks.push(data.dto as PlaylistTrackDto);
      }
      return data?.dto as PlaylistTrackDto;
    },

    async updateTrack(playlistId: string, trackId: string, track: Partial<PlaylistTrackDto>) {
      const { data } = await api.put(`${baseUrl}/${playlistId}/tracks/${trackId}`, track);
      if (data?.dto) {
        const updated = data.dto as PlaylistTrackDto;
        const pl = this.playlists.find((p) => p.id === playlistId);
        if (pl) {
          const idx = pl.tracks.findIndex((t) => t.id === trackId);
          if (idx !== -1) pl.tracks[idx] = updated;
        }
        // The track being played keeps its new title in the player.
        if (this.currentTrack?.id === trackId) this.currentTrack = { ...this.currentTrack, title: updated.title };
      }
    },

    async deleteTrack(playlistId: string, trackId: string) {
      try {
        await api.delete(`${baseUrl}/${playlistId}/tracks/${trackId}`);
        const pl = this.playlists.find((p) => p.id === playlistId);
        if (pl) pl.tracks = pl.tracks.filter((t) => t.id !== trackId);
      } catch (e) { handleApiError(e); }
    },

    /**
     * Moves a track to `toIndex` in its playlist (shown at once); a failure is shown and the
     * server's order reloaded.
     */
    async moveTrack(playlistId: string, trackId: string, toIndex: number) {
      const pl = this.playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const sorted = [...pl.tracks].sort((a, b) => a.order - b.order);
      const from = sorted.findIndex((t) => t.id === trackId);
      const to = Math.max(0, Math.min(sorted.length - 1, toIndex));
      if (from === -1 || from === to) return;
      const [moved] = sorted.splice(from, 1);
      sorted.splice(to, 0, moved!);
      const orders = sorted.map((t, i) => ({ id: t.id, order: i }));
      sorted.forEach((t, i) => { t.order = i; });
      pl.tracks = sorted;
      try {
        await api.post(`${baseUrl}/${playlistId}/tracks/reorder`, orders);
      } catch (e) {
        handleApiError(e);
        const cid = pl.campaignId;
        if (cid) await this.fetchByCampaign(cid);
      }
    },

    async broadcastPlay(campaignId: string, trackId: string, loopTrack: boolean, loopPlaylist: boolean) {
      try {
        await api.post(`${baseUrl}/campaign/${campaignId}/play`, { trackId, loopTrack, loopPlaylist });
      } catch (e) { handleApiError(e); }
    },

    /** What the campaign plays now (page opened or reloaded during the session); null when nothing. */
    async fetchNowPlaying(campaignId: string): Promise<NowPlayingDto | null> {
      try {
        const res = await api.get<NowPlayingDto>(`${baseUrl}/campaign/${campaignId}/now`, { validateStatus: (s) => s < 500 });
        if (res.status !== 200 || !res.data?.track) return null;
        this.setPlaying(res.data.track, res.data.loopTrack, res.data.loopPlaylist);
        return res.data;
      } catch {
        return null;
      }
    },
    /**
     * GM: loops for the next plays; while a track plays they are sent to everyone at once.
     * A refusal is shown and the server's state reloaded.
     */
    async setLoops(campaignId: string, loopTrack: boolean, loopPlaylist: boolean) {
      this.loopTrack = loopTrack;
      this.loopPlaylist = loopPlaylist;
      if (!this.isPlaying) return;
      try {
        await api.put(`${baseUrl}/campaign/${campaignId}/loops`, { loopTrack, loopPlaylist });
      } catch (e) {
        handleApiError(e);
        await this.fetchNowPlaying(campaignId);
      }
    },
    async broadcastStop(campaignId: string) {
      try {
        await api.post(`${baseUrl}/campaign/${campaignId}/stop`);
      } catch (e) { handleApiError(e); }
    },

    // Called by SignalR handler
    setPlaying(track: PlaylistTrackDto, loopTrack: boolean, loopPlaylist: boolean) {
      this.currentTrack = track;
      this.loopTrack = loopTrack;
      this.loopPlaylist = loopPlaylist;
      this.isPlaying = true;
    },

    setStopped() {
      this.currentTrack = null;
      this.isPlaying = false;
    },
    setLoopFlags(loopTrack: boolean, loopPlaylist: boolean) {
      this.loopTrack = loopTrack;
      this.loopPlaylist = loopPlaylist;
    },

    /** Playlist holding a track (GM: playlists loaded). */
    playlistOf(trackId: string): PlaylistDto | null {
      return this.playlists.find((p) => p.tracks.some((t) => t.id === trackId)) ?? null;
    },

    /** Track before (-1) or after (+1) `trackId` in its playlist, wrapping around; null if alone. */
    neighbour(trackId: string, delta: 1 | -1): PlaylistTrackDto | null {
      const pl = this.playlistOf(trackId);
      if (!pl || pl.tracks.length < 2) return null;
      const sorted = [...pl.tracks].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((t) => t.id === trackId);
      return sorted[(idx + delta + sorted.length) % sorted.length] ?? null;
    },

    replacePlaylist(pl: PlaylistDto) {
      const idx = this.playlists.findIndex((p) => p.id === pl.id);
      if (idx !== -1) this.playlists[idx] = pl;
    },

    clear() {
      this.playlists = [];
      this.currentTrack = null;
      this.isPlaying = false;
    },
  },
});
