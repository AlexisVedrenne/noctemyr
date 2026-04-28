using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Encounter
{
    public class EncounterTemplateDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }
        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;
        [JsonPropertyName("entries")]
        public List<EncounterTemplateEntryDto> Entries { get; set; } = new();
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
    }
}
