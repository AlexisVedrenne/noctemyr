using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    /// <summary>What a campaign invitation link leads to, shown before joining.</summary>
    public class CampaignInvitePreviewDto
    {
        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }

        [JsonPropertyName("campaignName")]
        public string? CampaignName { get; set; }

        [JsonPropertyName("worldName")]
        public string? WorldName { get; set; }

        [JsonPropertyName("gmPseudo")]
        public string? GmPseudo { get; set; }

        /// <summary>The caller already belongs to the campaign: joining changes nothing.</summary>
        [JsonPropertyName("alreadyMember")]
        public bool AlreadyMember { get; set; }
    }
}
