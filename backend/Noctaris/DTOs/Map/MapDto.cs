using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class MapDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }
        [JsonPropertyName("description")]
        public string? Description { get; set; }
        [JsonPropertyName("gridSize")]
        public int GridSize { get; set; }
        [JsonPropertyName("showGrid")]
        public bool ShowGrid { get; set; } = true;
        [JsonPropertyName("stages")]
        public ICollection<MapStageDto>? Stages { get; set; }
        [JsonPropertyName("campaign")]
        public CampaignDto? Campaign { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
