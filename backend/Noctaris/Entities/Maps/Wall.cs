namespace Noctaris.Entities
{
    public class Wall
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage MapStage { get; set; } = null!;
        public float X1 { get; set; }
        public float Y1 { get; set; }
        public float X2 { get; set; }
        public float Y2 { get; set; }
        // solid | invisible | door | window
        public string Type { get; set; } = "solid";
        public bool IsDoorOpen { get; set; } = false;
        public bool IsDoorLocked { get; set; } = false;
        // null = silencieux, "wood" | "metal" | "stone" | "magic" | "heavy-stone"
        public string? SoundPreset { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
