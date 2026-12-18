namespace Noctaris.DTOs.GameSystem
{
    /// <summary>A game system and its place on this instance. Summary, logo and rules come with the front code.</summary>
    public class GameSystemDefinitionDto
    {
        public Guid Id { get; set; }
        public string Key { get; set; } = string.Empty;
        /// <summary>Name given by the system's code (the key when the system has no code).</summary>
        public string Label { get; set; } = string.Empty;
        public bool IsVisible { get; set; }
        public bool IsDeprecated { get; set; }
        public int SortOrder { get; set; }
        public bool HasImplementation { get; set; }
    }
}
