namespace Noctaris.DTOs.Combat
{
    /// <summary>Damage or heal applied to one or more participants of a combat.</summary>
    public class ApplyCombatHpDto
    {
        public List<Guid> ParticipantIds { get; set; } = new();

        /// <summary>Positive amount of HP.</summary>
        public int Amount { get; set; }

        /// <summary>"damage" or "heal".</summary>
        public string Kind { get; set; } = string.Empty;
    }
}
