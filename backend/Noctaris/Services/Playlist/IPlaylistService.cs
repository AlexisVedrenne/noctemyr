using Noctaris.DTOs.Playlist;

namespace Noctaris.Services.Playlist
{
    public interface IPlaylistService
    {
        Task<ICollection<PlaylistDto>> FetchByCampaignAsync(Guid campaignId);
        Task<PlaylistDto> CreateAsync(Guid campaignId, string name, string originClientId);
        Task<PlaylistDto> RenameAsync(Guid playlistId, string name, string originClientId);
        Task DeleteAsync(Guid playlistId, string originClientId);
        Task<PlaylistTrackDto> AddTrackAsync(Guid playlistId, PlaylistTrackDto dto, string originClientId);
        Task<PlaylistTrackDto> UpdateTrackAsync(Guid trackId, PlaylistTrackDto dto, string originClientId);
        Task DeleteTrackAsync(Guid trackId, string originClientId);
        Task ReorderTracksAsync(Guid playlistId, IEnumerable<(Guid trackId, int order)> orders);
        Task BroadcastPlayAsync(Guid campaignId, Guid trackId, bool loopTrack, bool loopPlaylist, string originClientId);
        Task BroadcastStopAsync(Guid campaignId, string originClientId);
        NowPlayingDto? GetNowPlaying(Guid campaignId);
        Task SetLoopsAsync(Guid campaignId, bool loopTrack, bool loopPlaylist, string originClientId);
    }
}
