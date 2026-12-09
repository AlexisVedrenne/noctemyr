import { z } from 'zod';

export const PlaylistTrackDtoSchema = z.object({
  id: z.string(),
  playlistId: z.string(),
  order: z.number(),
  title: z.string(),
  sourceType: z.enum(['file', 'youtube']),
  mediaFileId: z.string().nullable(),
  youtubeUrl: z.string().nullable(),
});

export const PlaylistDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  campaignId: z.string(),
  tracks: z.array(PlaylistTrackDtoSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PlaylistTrackDto = z.infer<typeof PlaylistTrackDtoSchema>;
export type PlaylistDto = z.infer<typeof PlaylistDtoSchema>;

/** What the campaign is playing (GET playlist/campaign/{id}/now). */
export interface NowPlayingDto {
  track: PlaylistTrackDto;
  loopTrack: boolean;
  loopPlaylist: boolean;
  /** Seconds since the track started: the client resumes there. */
  elapsedSeconds: number;
}

export interface PlaylistPlayEvent {
  track: PlaylistTrackDto;
  loopTrack: boolean;
  loopPlaylist: boolean;
}
