namespace Noctaris.Entities
{
    public class GameSystemDefinition
    {
        public Guid Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? RulesContent { get; set; }
        public string? IconUrl { get; set; }
        public string? ConfigJson { get; set; }
        public bool IsVisible { get; set; } = true;
        public bool IsDeprecated { get; set; } = false;
        public int SortOrder { get; set; } = 0;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
