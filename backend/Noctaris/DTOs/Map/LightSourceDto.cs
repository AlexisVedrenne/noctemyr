using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class LightSourceDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("mapStageId")]
        public Guid MapStageId { get; set; }

        [JsonPropertyName("positionX")]
        public float PositionX { get; set; }

        [JsonPropertyName("positionY")]
        public float PositionY { get; set; }

        [JsonPropertyName("label")]
        public string? Label { get; set; }

        [JsonPropertyName("colorHex")]
        public string ColorHex { get; set; } = "#ffc864";

        [JsonPropertyName("rangeMeters")]
        public float RangeMeters { get; set; } = 6f;

        [JsonPropertyName("attenuationMeters")]
        public float AttenuationMeters { get; set; } = 0f;

        [JsonPropertyName("intensity")]
        public float Intensity { get; set; } = 1f;

        [JsonPropertyName("animation")]
        public string Animation { get; set; } = "none";

        [JsonPropertyName("isActive")]
        public bool IsActive { get; set; } = true;
    }
}
