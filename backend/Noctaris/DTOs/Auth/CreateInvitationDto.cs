using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class CreateInvitationDto
    {
        [JsonPropertyName("email")]
        public string? Email { get; set; }

        [JsonPropertyName("assignedRole")]
        public string AssignedRole { get; set; } = "Player";

        [JsonPropertyName("expiresInHours")]
        public int ExpiresInHours { get; set; } = 72;
    }
}
