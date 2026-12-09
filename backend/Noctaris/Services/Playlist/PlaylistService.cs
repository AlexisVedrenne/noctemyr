using AutoMapper;
using Noctaris.DTOs.Playlist;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.PlaylistRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Playlist
{
    public class PlaylistService : IPlaylistService
    {
        private readonly IPlaylistRepository _repo;
        private readonly IRealtimeNotifier _realtime;
        private readonly IMapper _mapper;
        private readonly IPlaybackStateStore _playback;

        public PlaylistService(IPlaylistRepository repo, IRealtimeNotifier realtime, IMapper mapper, IPlaybackStateStore playback)
        {
            _repo = repo;
            _realtime = realtime;
            _mapper = mapper;
            _playback = playback;
        }

        /// <summary>The music stops for everyone when the track playing (or its playlist) is deleted.</summary>
        private async Task StopIfPlayingAsync(Guid campaignId, Func<PlaylistTrackDto, bool> isGone, string originClientId)
        {
            var state = _playback.Get(campaignId);
            if (state == null || !isGone(state.Track)) return;
            _playback.Clear(campaignId);
            await _realtime.BroadcastPlaylistStop(campaignId.ToString(), string.Empty);
        }

        public async Task<ICollection<PlaylistDto>> FetchByCampaignAsync(Guid campaignId)
        {
            var playlists = await _repo.FetchByCampaignAsync(campaignId);
            return _mapper.Map<ICollection<PlaylistDto>>(playlists);
        }

        public async Task<PlaylistDto> CreateAsync(Guid campaignId, string name, string originClientId)
        {
            var playlist = new Entities.Playlist { CampaignId = campaignId, Name = name };
            var created = await _repo.CreateAsync(playlist);
            return _mapper.Map<PlaylistDto>(created);
        }

        public async Task<PlaylistDto> RenameAsync(Guid playlistId, string name, string originClientId)
        {
            var playlist = await _repo.FetchByIdAsync(playlistId)
                ?? throw new AppException("Playlist introuvable.", 404);
            playlist.Name = name;
            var updated = await _repo.UpdateAsync(playlist);
            return _mapper.Map<PlaylistDto>(updated);
        }

        public async Task DeleteAsync(Guid playlistId, string originClientId)
        {
            var playlist = await _repo.FetchByIdAsync(playlistId)
                ?? throw new AppException("Playlist introuvable.", 404);
            await _repo.DeleteAsync(playlist);
            await StopIfPlayingAsync(playlist.CampaignId, t => t.PlaylistId == playlistId, originClientId);
        }

        public async Task<PlaylistTrackDto> AddTrackAsync(Guid playlistId, PlaylistTrackDto dto, string originClientId)
        {
            var playlist = await _repo.FetchByIdAsync(playlistId)
                ?? throw new AppException("Playlist introuvable.", 404);

            int nextOrder = playlist.Tracks.Count > 0
                ? playlist.Tracks.Max(t => t.Order) + 1
                : 0;

            var track = new PlaylistTrack
            {
                PlaylistId = playlistId,
                Title = dto.Title,
                SourceType = dto.SourceType,
                MediaFileId = dto.MediaFileId,
                YoutubeUrl = dto.YoutubeUrl,
                Order = nextOrder,
            };
            var created = await _repo.AddTrackAsync(track);
            return _mapper.Map<PlaylistTrackDto>(created);
        }

        public async Task<PlaylistTrackDto> UpdateTrackAsync(Guid trackId, PlaylistTrackDto dto, string originClientId)
        {
            var track = await _repo.FetchTrackByIdAsync(trackId)
                ?? throw new AppException("Piste introuvable.", 404);
            track.Title = dto.Title;
            track.SourceType = dto.SourceType;
            track.MediaFileId = dto.MediaFileId;
            track.YoutubeUrl = dto.YoutubeUrl;
            var updated = await _repo.UpdateTrackAsync(track);
            return _mapper.Map<PlaylistTrackDto>(updated);
        }

        public async Task DeleteTrackAsync(Guid trackId, string originClientId)
        {
            var track = await _repo.FetchTrackByIdAsync(trackId)
                ?? throw new AppException("Piste introuvable.", 404);
            var campaignId = (await _repo.FetchByIdAsync(track.PlaylistId))?.CampaignId;
            await _repo.DeleteTrackAsync(track);
            if (campaignId is Guid cid) await StopIfPlayingAsync(cid, t => t.Id == trackId, originClientId);
        }

        public async Task ReorderTracksAsync(Guid playlistId, IEnumerable<(Guid trackId, int order)> orders)
        {
            foreach (var (trackId, order) in orders)
            {
                var track = await _repo.FetchTrackByIdAsync(trackId);
                if (track == null || track.PlaylistId != playlistId) continue;
                track.Order = order;
                await _repo.UpdateTrackAsync(track);
            }
        }

        public async Task BroadcastPlayAsync(Guid campaignId, Guid trackId, bool loopTrack, bool loopPlaylist, string originClientId)
        {
            var track = await _repo.FetchTrackByIdAsync(trackId)
                ?? throw new AppException("Piste introuvable.", 404);
            var dto = _mapper.Map<PlaylistTrackDto>(track);
            _playback.Set(campaignId, new PlaybackState(dto, loopTrack, loopPlaylist, DateTime.UtcNow));
            await _realtime.BroadcastPlaylistPlay(campaignId.ToString(), dto, loopTrack, loopPlaylist, originClientId);
        }

        public async Task BroadcastStopAsync(Guid campaignId, string originClientId)
        {
            _playback.Clear(campaignId);
            await _realtime.BroadcastPlaylistStop(campaignId.ToString(), originClientId);
        }

        public NowPlayingDto? GetNowPlaying(Guid campaignId)
        {
            var state = _playback.Get(campaignId);
            return state == null ? null : new NowPlayingDto
            {
                Track = state.Track,
                LoopTrack = state.LoopTrack,
                LoopPlaylist = state.LoopPlaylist,
                ElapsedSeconds = (DateTime.UtcNow - state.StartedAt).TotalSeconds,
            };
        }

        public async Task SetLoopsAsync(Guid campaignId, bool loopTrack, bool loopPlaylist, string originClientId)
        {
            var state = _playback.Get(campaignId)
                ?? throw new AppException("Aucune lecture en cours.", 409);
            _playback.Set(campaignId, state with { LoopTrack = loopTrack, LoopPlaylist = loopPlaylist });
            await _realtime.BroadcastPlaylistLoopsChanged(campaignId.ToString(), loopTrack, loopPlaylist, originClientId);
        }
    }
}
