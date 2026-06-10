using Noctaris.Helpers;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.User
{
    public class ChangePasswordDto
    {
        [Required]
        [JsonPropertyName("currentPassword")]
        public string CurrentPassword { get; set; }

        [Required]
        [StrongPassword]
        [JsonPropertyName("newPassword")]
        public string NewPassword { get; set; }
    }
}
