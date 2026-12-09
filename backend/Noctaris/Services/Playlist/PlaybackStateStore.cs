using System.Collections.Concurrent;
using Noctaris.DTOs.Playlist;

namespace Noctaris.Services.Playlist
{
    /// <summary>What a campaign is playing: the track, its loops and when it started.</summary>
    public sealed record PlaybackState(PlaylistTrackDto Track, bool LoopTrack, bool LoopPlaylist, DateTime StartedAt);

    /// <summary>
    /// The track each campaign is playing, kept in memory (singleton) so that a page opened or reloaded
    /// during the session resumes the music. Lost when the server restarts: playback is session-only.
    /// </summary>
    public interface IPlaybackStateStore
    {
        PlaybackState? Get(Guid campaignId);
        void Set(Guid campaignId, PlaybackState state);
        void Clear(Guid campaignId);
    }

    public sealed class PlaybackStateStore : IPlaybackStateStore
    {
        private readonly ConcurrentDictionary<Guid, PlaybackState> _states = new();

        public PlaybackState? Get(Guid campaignId) => _states.TryGetValue(campaignId, out var s) ? s : null;
        public void Set(Guid campaignId, PlaybackState state) => _states[campaignId] = state;
        public void Clear(Guid campaignId) => _states.TryRemove(campaignId, out _);
    }
}
