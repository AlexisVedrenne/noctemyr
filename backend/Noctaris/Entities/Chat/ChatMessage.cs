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
        public Guid? TargetUserId { get; set; }
        // 0 = Text, 1 = DiceRoll
        public int MessageType { get; set; } = 0;
        public string? DiceFormula { get; set; }
        public int? DiceTotal { get; set; }
        public string? DiceDetails { get; set; }
        public string? DiceLabel { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
