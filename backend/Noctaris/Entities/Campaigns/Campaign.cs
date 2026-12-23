namespace Noctaris.Entities
{
    public class Campaign
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string? Description { get; set; }
        public World World { get; set; }
        public Guid WorldId { get; set; }
        public ICollection<CampaignUserRole>? CampaignUserRoles { get; set; } = new List<CampaignUserRole>();
        public ICollection<Map>? Maps { get; set; } = new List<Map>();
        public ICollection<Character>? Characters { get; set; } = new List<Character>();
        public ICollection<ChatMessage>? Messages { get; set; } = new List<ChatMessage>();
        public MediaFile? Cover { get; set; }
        public Guid? CoverId { get; set; }
        public string Tags { get; set; } = string.Empty;
        public bool IsPublic { get; set; } = false;
        public string GameSystemKey { get; set; } = "simple-jdr";
        /// <summary>Ambiance (animated scenery + music) chosen in the catalogue; null = its game system's.</summary>
        public string? AmbianceKey { get; set; }
        public string? SettingsJson { get; set; }
        /// <summary>Settings of its game system (generic: stats, gauges, dice), checked by IGameSystem.NormalizeConfig; null = none.</summary>
        public string? GameSystemConfig { get; set; }
        public Guid? ActiveStageId { get; set; }
        /// <summary>When the GM last changed the players' level: a player's token moved after it (portal) wins over it.</summary>
        public DateTime? ActiveStageChangedAt { get; set; }
        public CampaignStatus Status { get; set; } = CampaignStatus.Preparation;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    }
}
