using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class MapStageTokenDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }
        [JsonPropertyName("width")]
        public int Width { get; set; }
        [JsonPropertyName("height")]
        public int Height { get; set; }
        [JsonPropertyName("level")]
        public int Level { get; set; } = 0;

        [JsonPropertyName("mediaFileId")]
        public Guid? mediaFileId { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
