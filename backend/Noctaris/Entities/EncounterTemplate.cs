namespace Noctaris.Entities
{
    public class EncounterTemplate
    {
        public Guid Id { get; set; }
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;
        public string Name { get; set; } = string.Empty;
        public ICollection<EncounterTemplateEntry> Entries { get; set; } = new List<EncounterTemplateEntry>();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
