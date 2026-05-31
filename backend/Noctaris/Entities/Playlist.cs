namespace Noctaris.Entities
{
    public class Playlist
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public Campaign Campaign { get; set; } = null!;
        public Guid CampaignId { get; set; }
        public ICollection<PlaylistTrack> Tracks { get; set; } = new List<PlaylistTrack>();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
