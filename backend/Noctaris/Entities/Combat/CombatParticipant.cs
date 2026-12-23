namespace Noctaris.Entities
{
    public class CombatParticipant
    {
        public Guid Id { get; set; }
        public Guid CombatSessionId { get; set; }
        public CombatSession CombatSession { get; set; } = null!;
        public Guid? TokenId { get; set; }
        public Token? Token { get; set; }
        public Guid? CharacterId { get; set; }
        public Character? Character { get; set; }
        public string Name { get; set; } = string.Empty;  // used when no Character linked
        public int Initiative { get; set; } = 0;          // D20 result (1-20), higher = goes first
        public int CurrentHp { get; set; } = 0;
        public int MaxHp { get; set; } = 0;
        public bool HpVisible { get; set; } = true;       // MJ controls whether players see HP bar
        public int Order { get; set; } = 0;               // display order (can be manually reordered via drag)
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
