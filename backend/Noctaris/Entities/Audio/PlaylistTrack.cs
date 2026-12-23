namespace Noctaris.Entities
{
    public class PlaylistTrack
    {
        public Guid Id { get; set; }
        public Playlist Playlist { get; set; } = null!;
        public Guid PlaylistId { get; set; }
        public int Order { get; set; } = 0;
        public string Title { get; set; } = string.Empty;
        public string SourceType { get; set; } = "file"; // "file" | "youtube"
        public Guid? MediaFileId { get; set; }
        public string? YoutubeUrl { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
