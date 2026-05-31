using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Playlist
{
    public class PlaylistDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }

        [JsonPropertyName("tracks")]
        public ICollection<PlaylistTrackDto> Tracks { get; set; } = new List<PlaylistTrackDto>();

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }

        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
    }
}
