using Noctaris.DTOs.Playlist;

namespace Noctaris.Services.Realtime
{
    // Music.
    public sealed partial class RealtimeNotifier
    {
        public Task BroadcastPlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistPlay(campaignId, track, loopTrack, loopPlaylist, originClientId);

        public Task BroadcastPlaylistStop(string campaignId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistStop(campaignId, originClientId);

        public Task BroadcastPlaylistLoopsChanged(string campaignId, bool loopTrack, bool loopPlaylist, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistLoopsChanged(campaignId, loopTrack, loopPlaylist, originClientId);
    }
}
