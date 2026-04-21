using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CreateChatMessageDto
    {
        [JsonPropertyName("content")]
        public string Content { get; set; }

        [JsonPropertyName("authorId")]
        public Guid? AuthorId { get; set; }

        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }
        [JsonPropertyName("targetUserId")]
        public Guid? TargetUserId { get; set; }
    }
}
