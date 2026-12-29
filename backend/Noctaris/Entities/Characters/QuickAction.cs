namespace Noctaris.Entities
{
    /// <summary>
    /// A shortcut of a user for a character in one campaign (the bar at the bottom of the game). Either an
    /// action declared by the sheet of the game system (<see cref="ActionKey"/>), or a free roll
    /// (<see cref="Formula"/>): never both. Personal: nobody else reads it, not even the GM.
    /// </summary>
    public class QuickAction
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
        public Guid CharacterId { get; set; }
        public Character Character { get; set; } = null!;
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;
        /// <summary>Key given by the sheet ("attack.melee"); the server does not know what it does.</summary>
        public string? ActionKey { get; set; }
        public string? Formula { get; set; }
        /// <summary>Name of a free roll; for an action, its name when it was pinned (shown while it is unavailable).</summary>
        public string Label { get; set; } = string.Empty;
        public int Position { get; set; }
    }
}
