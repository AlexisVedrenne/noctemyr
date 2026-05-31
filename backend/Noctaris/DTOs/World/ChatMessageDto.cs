using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class ChatMessageDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("content")]
        public string Content { get; set; }
        [JsonPropertyName("author")]
        public CharacterDto? Author { get; set; }
        [JsonPropertyName("senderPseudo")]
        public string SenderPseudo { get; set; } = string.Empty;
        [JsonPropertyName("senderUserId")]
        public Guid? SenderUserId { get; set; }
        [JsonPropertyName("campaign")]
        public CampaignDto? Campaign { get; set; }
        [JsonPropertyName("isShow")]
        public bool IsShow { get; set; }
        [JsonPropertyName("targetUserId")]
        public Guid? TargetUserId { get; set; }
        [JsonPropertyName("messageType")]
        public int MessageType { get; set; }
        [JsonPropertyName("diceFormula")]
        public string? DiceFormula { get; set; }
        [JsonPropertyName("diceTotal")]
        public int? DiceTotal { get; set; }
        [JsonPropertyName("diceDetails")]
        public string? DiceDetails { get; set; }
        [JsonPropertyName("diceLabel")]
        public string? DiceLabel { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
