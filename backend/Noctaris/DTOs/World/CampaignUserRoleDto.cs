using Noctaris.DTOs.User;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CampaignUserRoleDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string Name { get; set; }
        [JsonPropertyName("campaign")]
        public CampaignDto Campaign { get; set; }
        [JsonPropertyName("user")]
        public UserDto User { get; set; }
    }
}
