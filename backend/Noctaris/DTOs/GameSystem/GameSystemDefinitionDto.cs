namespace Noctaris.DTOs.GameSystem
{
    public class GameSystemDefinitionDto
    {
        public Guid Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? RulesContent { get; set; }
        public string? IconUrl { get; set; }
        public string? ConfigJson { get; set; }
        public bool IsVisible { get; set; }
        public bool IsDeprecated { get; set; }
        public int SortOrder { get; set; }
        public bool HasImplementation { get; set; }
    }
}
