using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Encounter
{
    public class EncounterTemplateEntryDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("characterId")]
        public Guid CharacterId { get; set; }
        [JsonPropertyName("characterName")]
        public string CharacterName { get; set; } = string.Empty;
        [JsonPropertyName("count")]
        public int Count { get; set; }
    }
}
