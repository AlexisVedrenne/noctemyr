namespace Noctaris.Entities
{
    public class CombatSession
    {
        public Guid Id { get; set; }
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;
        public Guid? MapStageId { get; set; }
        public MapStage? MapStage { get; set; }
        public CombatStatus Status { get; set; } = CombatStatus.Active;
        public int CurrentTurnIndex { get; set; } = 0;
        public int RoundNumber { get; set; } = 1;
        public ICollection<CombatParticipant> Participants { get; set; } = new List<CombatParticipant>();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }

    public enum CombatStatus { Active, Ended }
}
