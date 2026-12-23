
namespace Noctaris.Entities
{
    public class World
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public User Owner { get; set; }
        public ICollection<Campaign> Campaigns { get; set; } = new List<Campaign>();
        public MediaFile? Cover { get; set; }
        public ICollection<LoreArticle> LoreArticles { get; set; } = new List<LoreArticle>();
        public ICollection<TimelineEvent> TimelineEvents { get; set; } = new List<TimelineEvent>();
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
