using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class StagePortalDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("sourceStageId")]
        public Guid SourceStageId { get; set; }

        [JsonPropertyName("targetStageId")]
        public Guid TargetStageId { get; set; }

        [JsonPropertyName("posX")]
        public float PosX { get; set; } = 0;

        [JsonPropertyName("posY")]
        public float PosY { get; set; } = 0;

        [JsonPropertyName("targetX")]
        public float TargetX { get; set; } = 0;

        [JsonPropertyName("targetY")]
        public float TargetY { get; set; } = 0;

        [JsonPropertyName("returnPortalId")]
        public Guid? ReturnPortalId { get; set; }

        [JsonPropertyName("label")]
        public string? Label { get; set; }

        [JsonPropertyName("icon")]
        public string Icon { get; set; } = "mdi-door";
    }
}
