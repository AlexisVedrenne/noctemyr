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
        // Null when an older client leaves them out: the stored value is kept.
        [JsonPropertyName("syncWeather")]
        public bool? SyncWeather { get; set; }
        [JsonPropertyName("syncDayNight")]
        public bool? SyncDayNight { get; set; }
        /// <summary>Level whose weather / day-night the others take when a sync is turned on (the one the GM is looking at).</summary>
        [JsonPropertyName("syncFromStageId")]
        public Guid? SyncFromStageId { get; set; }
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
