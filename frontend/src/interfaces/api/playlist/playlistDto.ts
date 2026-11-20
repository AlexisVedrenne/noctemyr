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

export interface PlaylistPlayEvent {
  track: PlaylistTrackDto;
  loopTrack: boolean;
  loopPlaylist: boolean;
}
