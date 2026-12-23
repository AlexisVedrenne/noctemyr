namespace Noctaris.Entities
{
    /// <summary>
    /// A note written on a character in one campaign (the "Notes" tab of the sheet). Private (its author
    /// and the campaign's GMs) or shared (every member). Only its author edits it. A character shared
    /// between campaigns has separate notes in each.
    /// </summary>
    public class CharacterNote
    {
        public Guid Id { get; set; }
        public Guid CharacterId { get; set; }
        public Character Character { get; set; } = null!;
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;
        public Guid AuthorId { get; set; }
        public User Author { get; set; } = null!;
        public string Title { get; set; } = string.Empty;
        /// <summary>Rich text (HTML from the editor), sanitized by the client when shown.</summary>
        public string Content { get; set; } = string.Empty;
        public bool IsShared { get; set; }
        public bool IsPinned { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
