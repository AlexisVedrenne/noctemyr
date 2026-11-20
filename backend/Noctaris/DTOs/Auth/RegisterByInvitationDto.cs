using Noctaris.Helpers;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class RegisterByInvitationDto
    {
        [Required]
        [JsonPropertyName("token")]
        public string Token { get; set; }

        [Required]
        [JsonPropertyName("pseudo")]
        public string Pseudo { get; set; }

        [Required]
        [StrongPassword]
        [JsonPropertyName("password")]
        public string Password { get; set; }

        [Required]
        [JsonPropertyName("firstName")]
        public string FirstName { get; set; }

        [Required]
        [JsonPropertyName("lastName")]
        public string LastName { get; set; }

        /// <summary>Required when the invitation has no email (needed to reset the password later).</summary>
        [EmailAddress]
        [JsonPropertyName("email")]
        public string? Email { get; set; }
    }
}
