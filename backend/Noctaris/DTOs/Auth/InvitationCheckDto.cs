using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    /// <summary>Result of checking an invitation link before showing the sign-up form.</summary>
    public class InvitationCheckDto
    {
        [JsonPropertyName("valid")]
        public bool Valid { get; set; }

        /// <summary>The invitation carries an email: the form does not ask for one.</summary>
        [JsonPropertyName("hasEmail")]
        public bool HasEmail { get; set; }
    }
}
