namespace Noctaris.Entities
{
    public class TokenCondition
    {
        public Guid Id { get; set; }
        public Guid TokenId { get; set; }
        public Token Token { get; set; } = null!;
        public Guid ConditionDefinitionId { get; set; }
        public ConditionDefinition ConditionDefinition { get; set; } = null!;
        public string? Source { get; set; }
        public int? Duration { get; set; }
        public DateTime AppliedAt { get; set; } = DateTime.UtcNow;
    }
}
