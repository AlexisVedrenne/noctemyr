namespace Noctaris.Entities
{
    public class MjNote
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage MapStage { get; set; } = null!;
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
        public string Content { get; set; } = string.Empty;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
