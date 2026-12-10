using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CharacterTypeDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }

        /// <summary>Characters using it (read only).</summary>
        [JsonPropertyName("characterCount")]
        public int CharacterCount { get; set; }

        /// <summary>Account that owns it (read only).</summary>
        [JsonPropertyName("ownerId")]
        public Guid? OwnerId { get; set; }
    }
}
