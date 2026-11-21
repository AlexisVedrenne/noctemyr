using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    /// <summary>Result of POST /auth/invitation. The link is also shown to the admin, mail or not.</summary>
    public class InvitationCreatedDto
    {
        [JsonPropertyName("token")]
        public string Token { get; set; } = string.Empty;

        [JsonPropertyName("link")]
        public string Link { get; set; } = string.Empty;

        /// <summary>False when an email was given but could not be sent: the invitation still exists.</summary>
        [JsonPropertyName("emailSent")]
        public bool EmailSent { get; set; }
    }
}
