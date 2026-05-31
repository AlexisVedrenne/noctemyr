using Noctaris.Entities;

namespace Noctaris.Repositories.PlaylistRepo
{
    public interface IPlaylistRepository
    {
        Task<ICollection<Playlist>> FetchByCampaignAsync(Guid campaignId);
        Task<Playlist?> FetchByIdAsync(Guid id);
        Task<Playlist> CreateAsync(Playlist playlist);
        Task<Playlist> UpdateAsync(Playlist playlist);
        Task DeleteAsync(Playlist playlist);
        Task<PlaylistTrack?> FetchTrackByIdAsync(Guid trackId);
        Task<PlaylistTrack> AddTrackAsync(PlaylistTrack track);
        Task<PlaylistTrack> UpdateTrackAsync(PlaylistTrack track);
        Task DeleteTrackAsync(PlaylistTrack track);
    }
}
