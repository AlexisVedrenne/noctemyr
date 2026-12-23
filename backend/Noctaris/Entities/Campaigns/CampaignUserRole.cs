namespace Noctaris.Entities
{
    public class CampaignUserRole
    {
        public Guid Id { get; set; }
        public CampaignRole Name { get; set; }
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; }
        public Guid UserId { get; set; }
        public User User { get; set; }
        public string? Color { get; set; }
        public string? Pronouns { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}

public enum CampaignRole
{
    Player,
    GameMaster,
    Observer,
}