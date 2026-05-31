using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.PlaylistRepo
{
    public class PlaylistRepository : IPlaylistRepository
    {
        private readonly NoctarisContext _context;

        public PlaylistRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<Playlist>> FetchByCampaignAsync(Guid campaignId)
        {
            return await _context.Playlists
                .Where(p => p.CampaignId == campaignId)
                .Include(p => p.Tracks.OrderBy(t => t.Order))
                .OrderBy(p => p.CreatedAt)
                .ToListAsync();
        }

        public async Task<Playlist?> FetchByIdAsync(Guid id)
        {
            return await _context.Playlists
                .Include(p => p.Tracks.OrderBy(t => t.Order))
                .SingleOrDefaultAsync(p => p.Id == id);
        }

        public async Task<Playlist> CreateAsync(Playlist playlist)
        {
            _context.Playlists.Add(playlist);
            await _context.SaveChangesAsync();
            return (await FetchByIdAsync(playlist.Id))!;
        }

        public async Task<Playlist> UpdateAsync(Playlist playlist)
        {
            playlist.UpdatedAt = DateTime.UtcNow;
            _context.Playlists.Update(playlist);
            await _context.SaveChangesAsync();
            return (await FetchByIdAsync(playlist.Id))!;
        }

        public async Task DeleteAsync(Playlist playlist)
        {
            _context.Playlists.Remove(playlist);
            await _context.SaveChangesAsync();
        }

        public async Task<PlaylistTrack?> FetchTrackByIdAsync(Guid trackId)
        {
            return await _context.PlaylistTracks
                .SingleOrDefaultAsync(t => t.Id == trackId);
        }

        public async Task<PlaylistTrack> AddTrackAsync(PlaylistTrack track)
        {
            _context.PlaylistTracks.Add(track);
            await _context.SaveChangesAsync();
            return track;
        }

        public async Task<PlaylistTrack> UpdateTrackAsync(PlaylistTrack track)
        {
            _context.PlaylistTracks.Update(track);
            await _context.SaveChangesAsync();
            return track;
        }

        public async Task DeleteTrackAsync(PlaylistTrack track)
        {
            _context.PlaylistTracks.Remove(track);
            await _context.SaveChangesAsync();
        }
    }
}
