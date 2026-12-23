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

        // none | torch | fire | flicker | pulse | breathe | magic | strobe | emergency | waves | chroma | ghost
        public string Animation { get; set; } = "none";
        /// <summary>0 = paused, 0.5 = normal, 1 = twice as fast.</summary>
        public float AnimationSpeed { get; set; } = 0.5f;
        /// <summary>0 = still, 0.5 = normal, 1 = twice as strong.</summary>
        public float AnimationIntensity { get; set; } = 0.5f;
        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
