using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CharacterTypeDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }

    }
}
