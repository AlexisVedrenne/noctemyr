namespace Noctaris.DTOs.Combat
{
    /// <summary>Every participant id of the session, in the new turn order.</summary>
    public class ReorderCombatParticipantsDto
    {
        public List<Guid> ParticipantIds { get; set; } = new();
    }
}
