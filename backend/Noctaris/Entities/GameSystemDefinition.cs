namespace Noctaris.Entities
{
    /// <summary>
    /// What the instance does with a game system: offered or not, deprecated, order. Everything shown
    /// about the system (name, summary, logo, rules) ships with its code (front: game-systems/<key>/).
    /// A row is created at startup for each system that has code (GameSystemDefinitionService.EnsureDefinitionsAsync).
    /// </summary>
    public class GameSystemDefinition
    {
        public Guid Id { get; set; }
        public string Key { get; set; } = string.Empty;
        public bool IsVisible { get; set; } = true;
        public bool IsDeprecated { get; set; } = false;
        public int SortOrder { get; set; } = 0;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
