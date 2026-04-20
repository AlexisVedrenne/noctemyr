using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class ResetPasswordDto
    {
        [Required]
        [JsonPropertyName("token")]
        public string Token { get; set; }

        [Required]
        [MinLength(6)]
        [JsonPropertyName("newPassword")]
        public string NewPassword { get; set; }
    }
}
