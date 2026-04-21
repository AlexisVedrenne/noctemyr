using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class UpdateCampaignStatusDto
    {
        [JsonPropertyName("status")]
        public string Status { get; set; } = string.Empty;
    }
}
