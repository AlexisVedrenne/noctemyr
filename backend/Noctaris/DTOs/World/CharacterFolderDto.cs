using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CharacterFolderDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("campaignId")]
        public Guid CampaignId { get; set; }

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("parentFolderId")]
        public Guid? ParentFolderId { get; set; }
    }
}
