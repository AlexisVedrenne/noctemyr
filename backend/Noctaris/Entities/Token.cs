namespace Noctaris.Entities
{
    public class Token
    {
        public Guid Id { get; set; }
        public float PositionX { get; set; } = 0;
        public float PositionY { get; set; }= 0;
        public float Rotation { get; set; } = 0;
        public Guid StageId { get; set; }
        public MapStage Stage { get; set; }
        public Character Character { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public ICollection<TokenCondition> Conditions { get; set; } = new List<TokenCondition>();
    }
}
