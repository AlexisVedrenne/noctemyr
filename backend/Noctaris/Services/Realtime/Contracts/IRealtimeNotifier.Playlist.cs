using Noctaris.DTOs.Playlist;

namespace Noctaris.Services.Realtime
{
    // Music.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastPlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId);
        Task BroadcastPlaylistStop(string campaignId, string originClientId);
        Task BroadcastPlaylistLoopsChanged(string campaignId, bool loopTrack, bool loopPlaylist, string originClientId);
    }
}
