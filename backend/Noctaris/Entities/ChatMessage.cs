namespace Noctaris.Entities
{
    public class ChatMessage
    {
        public Guid Id { get; set; }
        public string Content { get; set; }
        public Guid? AuthorId { get; set; }
        public Character? Author { get; set; }
        public Guid? UserId { get; set; }
        public string SenderPseudo { get; set; } = string.Empty;
        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; }
        public bool IsShow { get; set; } = true;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
