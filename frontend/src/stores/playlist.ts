import { defineStore } from 'pinia';
import type { PlaylistDto, PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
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

    async createPlaylist(campaignId: string, name: string) {
      try {
        const { data } = await api.post(`${baseUrl}/campaign/${campaignId}`, { name });
        if (data?.dto) this.playlists.push(data.dto as PlaylistDto);
        return data?.dto as PlaylistDto;
      } catch (e) { handleApiError(e); }
    },

    async renamePlaylist(id: string, name: string) {
      try {
        const { data } = await api.put(`${baseUrl}/${id}`, { name });
        if (data?.dto) this.replacePlaylist(data.dto as PlaylistDto);
      } catch (e) { handleApiError(e); }
    },

    async deletePlaylist(id: string) {
      try {
        await api.delete(`${baseUrl}/${id}`);
        this.playlists = this.playlists.filter((p) => p.id !== id);
      } catch (e) { handleApiError(e); }
    },

    async addTrack(playlistId: string, track: Omit<PlaylistTrackDto, 'id' | 'playlistId' | 'order'>) {
      try {
        const { data } = await api.post(`${baseUrl}/${playlistId}/tracks`, track);
        if (data?.dto) {
          const pl = this.playlists.find((p) => p.id === playlistId);
          if (pl) pl.tracks.push(data.dto as PlaylistTrackDto);
        }
        return data?.dto as PlaylistTrackDto;
      } catch (e) { handleApiError(e); }
    },

    async updateTrack(playlistId: string, trackId: string, track: Partial<PlaylistTrackDto>) {
      try {
        const { data } = await api.put(`${baseUrl}/${playlistId}/tracks/${trackId}`, track);
        if (data?.dto) {
          const pl = this.playlists.find((p) => p.id === playlistId);
          if (pl) {
            const idx = pl.tracks.findIndex((t) => t.id === trackId);
            if (idx !== -1) pl.tracks[idx] = data.dto as PlaylistTrackDto;
          }
        }
      } catch (e) { handleApiError(e); }
    },

    async deleteTrack(playlistId: string, trackId: string) {
      try {
        await api.delete(`${baseUrl}/${playlistId}/tracks/${trackId}`);
        const pl = this.playlists.find((p) => p.id === playlistId);
        if (pl) pl.tracks = pl.tracks.filter((t) => t.id !== trackId);
      } catch (e) { handleApiError(e); }
    },

    async reorderTracks(playlistId: string, orders: { id: string; order: number }[]) {
      try {
        await api.post(`${baseUrl}/${playlistId}/tracks/reorder`, orders);
        const pl = this.playlists.find((p) => p.id === playlistId);
        if (pl) {
          orders.forEach(({ id, order }) => {
            const t = pl.tracks.find((t) => t.id === id);
            if (t) t.order = order;
          });
          pl.tracks.sort((a, b) => a.order - b.order);
        }
      } catch (e) { handleApiError(e); }
    },

    async broadcastPlay(campaignId: string, trackId: string, loopTrack: boolean, loopPlaylist: boolean) {
      try {
        await api.post(`${baseUrl}/campaign/${campaignId}/play`, { trackId, loopTrack, loopPlaylist });
      } catch (e) { handleApiError(e); }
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
