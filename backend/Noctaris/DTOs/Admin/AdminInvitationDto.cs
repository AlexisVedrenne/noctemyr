using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Admin
{
    public class AdminInvitationDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("email")]
        public string? Email { get; set; }

        [JsonPropertyName("assignedRole")]
        public string AssignedRole { get; set; } = string.Empty;

        [JsonPropertyName("used")]
        public bool Used { get; set; }

        /// <summary>Null once used.</summary>
        [JsonPropertyName("token")]
        public string? Token { get; set; }

        [JsonPropertyName("expiresAt")]
        public DateTime ExpiresAt { get; set; }

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }

        [JsonPropertyName("createdByPseudo")]
        public string CreatedByPseudo { get; set; } = string.Empty;

        [JsonPropertyName("isExpired")]
        public bool IsExpired => DateTime.UtcNow > ExpiresAt;
    }
}
