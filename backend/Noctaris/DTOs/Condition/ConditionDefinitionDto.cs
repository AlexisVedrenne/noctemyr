using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Condition
{
    public class ConditionDefinitionDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("key")]
        public string Key { get; set; } = string.Empty;
        [JsonPropertyName("label")]
        public string Label { get; set; } = string.Empty;
        [JsonPropertyName("iconMdi")]
        public string IconMdi { get; set; } = string.Empty;
        [JsonPropertyName("color")]
        public string Color { get; set; } = "#ffffff";
        [JsonPropertyName("animationType")]
        public string AnimationType { get; set; } = "none";
        [JsonPropertyName("animationSpeed")]
        public string AnimationSpeed { get; set; } = "normal";
        [JsonPropertyName("showAura")]
        public bool ShowAura { get; set; }
        [JsonPropertyName("auraSize")]
        public string AuraSize { get; set; } = "medium";
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }

        /// <summary>Tokens currently carrying it (read only, filled by the list).</summary>
        [JsonPropertyName("usageCount")]
        public int UsageCount { get; set; }
    }
}
