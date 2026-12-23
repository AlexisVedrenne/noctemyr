namespace Noctaris.Entities
{
    public class StagePortal
    {
        public Guid Id { get; set; }
        public Guid SourceStageId { get; set; }
        public MapStage SourceStage { get; set; } = null!;
        public Guid TargetStageId { get; set; }
        public MapStage TargetStage { get; set; } = null!;
        public float PosX { get; set; } = 0;
        public float PosY { get; set; } = 0;
        public float TargetX { get; set; } = 0;
        public float TargetY { get; set; } = 0;
        public Guid? ReturnPortalId { get; set; }
        public StagePortal? ReturnPortal { get; set; }
        public string? Label { get; set; }
        public string Icon { get; set; } = "mdi-door";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
