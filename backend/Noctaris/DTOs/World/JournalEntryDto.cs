using System.Text.Json.Serialization;
using Noctaris.DTOs.User;

namespace Noctaris.DTOs.World
{
    public class JournalEntryDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("sessionDate")]
        public DateTime? SessionDate { get; set; }
        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
        [JsonPropertyName("author")]
        public OwnerDto? Author { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
