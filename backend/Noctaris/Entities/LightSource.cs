namespace Noctaris.Entities
{
    public class LightSource
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage MapStage { get; set; } = null!;

        public float PositionX { get; set; }
        public float PositionY { get; set; }

        public string? Label { get; set; }

        public string ColorHex { get; set; } = "#ffc864";
        public float RangeMeters { get; set; } = 6f;
        public float AttenuationMeters { get; set; } = 0f;
        public float Intensity { get; set; } = 1f;

        // none | torch | pulse
        public string Animation { get; set; } = "none";
        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
