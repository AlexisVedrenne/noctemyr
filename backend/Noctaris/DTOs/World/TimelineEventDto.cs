using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class TimelineEventDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("worldId")]
        public Guid WorldId { get; set; }
        [JsonPropertyName("fictiveDate")]
        public string FictiveDate { get; set; } = string.Empty;
        [JsonPropertyName("sortOrder")]
        public int SortOrder { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("description")]
        public string Description { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
    }

    public class CreateTimelineEventDto
    {
        [JsonPropertyName("worldId")]
        public Guid WorldId { get; set; }
        [JsonPropertyName("fictiveDate")]
        public string FictiveDate { get; set; } = string.Empty;
        [JsonPropertyName("sortOrder")]
        public int SortOrder { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("description")]
        public string Description { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
    }

    public class UpdateTimelineEventDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("fictiveDate")]
        public string FictiveDate { get; set; } = string.Empty;
        [JsonPropertyName("sortOrder")]
        public int SortOrder { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("description")]
        public string Description { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
    }
}
