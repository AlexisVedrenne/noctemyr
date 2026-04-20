using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CharacterVisionConfigDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("visionEnabled")]
        public bool VisionEnabled { get; set; } = false;

        [JsonPropertyName("visionRangeMeters")]
        public double VisionRangeMeters { get; set; } = 0;

        [JsonPropertyName("visionAngleDeg")]
        public double VisionAngleDeg { get; set; } = 360;

        [JsonPropertyName("visionMode")]
        public string VisionMode { get; set; } = "basic";
    }
}
