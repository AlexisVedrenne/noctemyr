namespace Noctaris.DTOs.Combat
{
    public class CombatSessionDto
    {
        public Guid Id { get; set; }
        public Guid CampaignId { get; set; }
        public Guid? MapStageId { get; set; }
        public string Status { get; set; } = string.Empty;
        public int CurrentTurnIndex { get; set; }
        public int RoundNumber { get; set; }
        public List<CombatParticipantDto> Participants { get; set; } = new();
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
