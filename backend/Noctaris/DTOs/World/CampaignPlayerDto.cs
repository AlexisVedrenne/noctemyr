using Noctaris.DTOs.Media;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CampaignPlayerDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("pseudo")]
        public string? Pseudo { get; set; }
        [JsonPropertyName("firstName")]
        public string? FirstName { get; set; }
        [JsonPropertyName("lastName")]
        public string? LastName { get; set; }
        [JsonPropertyName("picture")]
        public MediaFileDto? Picture { get; set; }
        [JsonPropertyName("campaignRole")]
        public string CampaignRole { get; set; } = "Player";
        [JsonPropertyName("color")]
        public string? Color { get; set; }
        [JsonPropertyName("pronouns")]
        public string? Pronouns { get; set; }
    }
}
