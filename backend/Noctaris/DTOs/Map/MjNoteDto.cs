using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class MjNoteDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("mapStageId")]
        public Guid MapStageId { get; set; }
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
    }

    public class UpsertMjNoteDto
    {
        [JsonPropertyName("mapStageId")]
        public Guid MapStageId { get; set; }
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
    }
}
