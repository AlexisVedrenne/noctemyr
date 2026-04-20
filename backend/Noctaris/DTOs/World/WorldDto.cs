using Noctaris.DTOs.Media;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class WorldDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string? Name { get; set; }
        [JsonPropertyName("description")]
        public string? Description { get; set; }
        [JsonPropertyName("owner")]
        public OwnerDto? Owner { get; set; }
        [JsonPropertyName("campaigns")]
        public ICollection<CampaignDto>? Campaigns { get; set; }
        [JsonPropertyName("cover")]
        public MediaFileDto? Cover { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
