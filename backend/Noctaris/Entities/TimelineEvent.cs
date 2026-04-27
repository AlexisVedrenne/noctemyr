namespace Noctaris.Entities
{
    public class TimelineEvent
    {
        public Guid Id { get; set; }
        public Guid WorldId { get; set; }
        public World World { get; set; } = null!;
        public string FictiveDate { get; set; } = string.Empty;
        public int SortOrder { get; set; } = 0;
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public bool IsPublic { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
