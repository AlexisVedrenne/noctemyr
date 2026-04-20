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
        public CharacterDto Author { get; set; }
        [JsonPropertyName("campaign")]
        public CampaignDto Campaign { get; set; }
        [JsonPropertyName("isShow")]
        public bool IsShow { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
