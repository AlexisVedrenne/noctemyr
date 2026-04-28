using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Condition
{
    public class AddTokenConditionDto
    {
        [JsonPropertyName("conditionDefinitionId")]
        public Guid ConditionDefinitionId { get; set; }
        [JsonPropertyName("source")]
        public string? Source { get; set; }
        [JsonPropertyName("duration")]
        public int? Duration { get; set; }
    }
}
