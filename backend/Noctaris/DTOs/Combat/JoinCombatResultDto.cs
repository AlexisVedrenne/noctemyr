namespace Noctaris.DTOs.Combat
{
    /// <summary>An initiative rolled by the server: die, roll, sheet bonus and total.</summary>
    public class InitiativeRollDto
    {
        public int Die { get; set; }
        public int Roll { get; set; }
        public int Bonus { get; set; }
        public int Total { get; set; }
        /// <summary>The die set aside when the roll had Advantage (Edge 1) or Disadvantage (Edge −1).</summary>
        public int? Dropped { get; set; }
        public int Edge { get; set; }
    }

    /// <summary>Answer to a token joining the fight: the session and the roll shown to whoever clicked.</summary>
    public class JoinCombatResultDto
    {
        public CombatSessionDto Session { get; set; } = null!;
        public InitiativeRollDto Roll { get; set; } = null!;
    }
}
