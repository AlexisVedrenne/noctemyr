namespace Noctaris.Entities
{
    public class LoreArticle
    {
        public Guid Id { get; set; }
        public Guid WorldId { get; set; }
        public World World { get; set; } = null!;
        public Guid? CharacterId { get; set; }
        public Character? Character { get; set; }
        /// <summary>Writer of the article; null for articles written before it was recorded.</summary>
        public Guid? AuthorId { get; set; }
        public User? Author { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Content { get; set; } = string.Empty;
        public bool IsPublic { get; set; } = false;
        public string Tags { get; set; } = string.Empty;
        public int Order { get; set; } = 0;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
