using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class UpdateJournalEntryDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("sessionDate")]
        public DateTime? SessionDate { get; set; }
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; } = false;
    }
}
