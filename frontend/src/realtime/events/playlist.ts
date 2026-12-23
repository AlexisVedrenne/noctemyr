import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import type { ServerEvents } from './serverEvents';

/** Music. */
export interface PlaylistHandlers {
  onPlaylistPlay?: (campaignId: string, track: PlaylistTrackDto, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => void;
  onPlaylistStop?: (campaignId: string, originClientId: string) => void;
  onPlaylistLoopsChanged?: (campaignId: string, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => void;
}

export const playlistEvents: ServerEvents<PlaylistHandlers> = {
  PlaylistPlay: true,
  PlaylistStop: true,
  PlaylistLoopsChanged: true,
};
