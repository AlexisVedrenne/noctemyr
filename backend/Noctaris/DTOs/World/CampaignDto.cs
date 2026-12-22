using Noctaris.DTOs.Map;
using Noctaris.DTOs.Media;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CampaignDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }
        [JsonPropertyName("description")]
        public string? Description { get; set; }
        [JsonPropertyName("world")]
        public WorldDto? World { get; set; }
        [JsonPropertyName("worldId")]
        public Guid WorldId { get; set; }
        [JsonPropertyName("status")]
        public string? Status { get; set; }
        [JsonPropertyName("cover")]
        public MediaFileDto? Cover { get; set; }
        [JsonPropertyName("coverMediaFileId")]
        public Guid? CoverMediaFileId { get; set; }
        [JsonPropertyName("tags")]
        public string Tags { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; } = false;
        /// <summary>
        /// Set at creation only (empty = "simple-jdr"). No default here: an update that
        /// leaves it out must not read as a switch to "simple-jdr" (refused for any
        /// campaign on another system).
        /// </summary>
        [JsonPropertyName("gameSystemKey")]
        public string? GameSystemKey { get; set; }
        /// <summary>Catalogue key of the ambiance; null = the game system's.</summary>
        [JsonPropertyName("ambianceKey")]
        public string? AmbianceKey { get; set; }
        /// <summary>Settings of the game system (JSON), read only here: changed by PUT campaign/{id}/system-config.</summary>
        [JsonPropertyName("gameSystemConfig")]
        public string? GameSystemConfig { get; set; }
        [JsonPropertyName("settingsJson")]
        public string? SettingsJson { get; set; }
        [JsonPropertyName("players")]
        public ICollection<CampaignPlayerDto>? Players { get; set; }
        [JsonPropertyName("maps")]
        public ICollection<MapDto>? Maps { get; set; }
        [JsonPropertyName("characters")]
        public ICollection<CharacterDto>? Characters { get; set; }
        [JsonPropertyName("messages")]
        public ICollection<ChatMessageDto>? Messages { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
