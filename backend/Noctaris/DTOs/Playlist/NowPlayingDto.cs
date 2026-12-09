namespace Noctaris.DTOs.Playlist
{
    /// <summary>The track a campaign is playing, for a page that opens during the session.</summary>
    public class NowPlayingDto
    {
        public PlaylistTrackDto Track { get; set; } = null!;
        public bool LoopTrack { get; set; }
        public bool LoopPlaylist { get; set; }
        /// <summary>Seconds since the track started (the client resumes there).</summary>
        public double ElapsedSeconds { get; set; }
    }

    public record PlaylistLoopsDto(bool LoopTrack, bool LoopPlaylist);
}
