using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Condition
{
    public class TokenConditionDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("tokenId")]
        public Guid TokenId { get; set; }
        [JsonPropertyName("conditionDefinitionId")]
        public Guid ConditionDefinitionId { get; set; }
        [JsonPropertyName("conditionDefinition")]
        public ConditionDefinitionDto? ConditionDefinition { get; set; }
        [JsonPropertyName("source")]
        public string? Source { get; set; }
        [JsonPropertyName("duration")]
        public int? Duration { get; set; }
        [JsonPropertyName("appliedAt")]
        public DateTime AppliedAt { get; set; }
    }
}
