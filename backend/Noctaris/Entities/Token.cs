namespace Noctaris.Entities
{
    public class Token
    {
        public Guid Id { get; set; }
        public float PositionX { get; set; } = 0;
        public float PositionY { get; set; }= 0;
        public float Rotation { get; set; } = 0;
        public Guid StageId { get; set; }
        public MapStage Stage { get; set; }
        public Character Character { get; set; }
        // Fiche propre au token (JSONB). Null = le token utilise Character.SheetData.
        // Renseignée seulement quand Character.TokensShareSheet = false.
        public string? SheetData { get; set; }
        // Marked by the GM: players see a boss health bar at the top of the screen while it is in sight.
        public bool IsBoss { get; set; } = false;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public ICollection<TokenCondition> Conditions { get; set; } = new List<TokenCondition>();
    }
}
