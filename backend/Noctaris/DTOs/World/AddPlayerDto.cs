using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class AddPlayerDto
    {
        [JsonPropertyName("idCampaign")]
        public Guid IdCampaign { get; set; }
        [JsonPropertyName("idPlayer")]
        public Guid IdPlayer { get; set; }
        /// <summary>Adds the user with this username (used instead of idPlayer when given).</summary>
        [JsonPropertyName("pseudo")]
        public string? Pseudo { get; set; }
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

    public class UpdatePlayerProfileDto
    {
        [JsonPropertyName("idCampaign")]
        public Guid IdCampaign { get; set; }
        [JsonPropertyName("idPlayer")]
        public Guid IdPlayer { get; set; }
        [JsonPropertyName("color")]
        public string? Color { get; set; }
        [JsonPropertyName("pronouns")]
        public string? Pronouns { get; set; }
    }
}
