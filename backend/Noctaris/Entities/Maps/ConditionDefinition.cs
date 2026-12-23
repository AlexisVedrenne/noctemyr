namespace Noctaris.Entities
{
    public class ConditionDefinition
    {
        public Guid Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string IconMdi { get; set; } = string.Empty;
        public string Color { get; set; } = "#ffffff";
        public string AnimationType { get; set; } = "none";
        public string AnimationSpeed { get; set; } = "normal";
        public bool ShowAura { get; set; } = false;
        public string AuraSize { get; set; } = "medium";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public ICollection<TokenCondition> TokenConditions { get; set; } = new List<TokenCondition>();
    }
}
