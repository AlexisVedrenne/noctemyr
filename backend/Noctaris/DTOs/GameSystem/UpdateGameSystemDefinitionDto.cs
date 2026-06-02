namespace Noctaris.DTOs.GameSystem
{
    public class UpdateGameSystemDefinitionDto
    {
        public string? Description { get; set; }
        public string? RulesContent { get; set; }
        public string? IconUrl { get; set; }
        public string? ConfigJson { get; set; }
        public bool IsVisible { get; set; }
        public bool IsDeprecated { get; set; }
        public int SortOrder { get; set; }
    }
}
