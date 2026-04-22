using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class AddPlayerDto
    {
        [JsonPropertyName("idCampaign")]
        public Guid IdCampaign { get; set; }
        [JsonPropertyName("idPlayer")]
        public Guid IdPlayer { get; set; }
        [JsonPropertyName("role")]
        public string? Role { get; set; }
    }

    public class UpdatePlayerRoleDto
    {
        [JsonPropertyName("idCampaign")]
        public Guid IdCampaign { get; set; }
        [JsonPropertyName("idPlayer")]
        public Guid IdPlayer { get; set; }
        [JsonPropertyName("role")]
        public string Role { get; set; } = "Player";
    }
}
