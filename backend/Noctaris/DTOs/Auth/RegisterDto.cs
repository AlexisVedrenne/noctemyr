using Noctaris.DTOs.User;
using Noctaris.Helpers;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class RegisterDto
    {
        [Required]
        [JsonPropertyName("pseudo")]
        public string Pseudo { get; set; }

        [Required]
        [StrongPassword]
        [JsonPropertyName("password")]
        public string Password { get; set; }

        [Required]
        [JsonPropertyName("email")]
        public string Email { get; set; }

        [Required]
        [JsonPropertyName("firstName")]
        public string FirstName { get; set; }

        [Required]
        [JsonPropertyName("lastName")]
        public string LastName { get; set; }

        [Required]
        [JsonPropertyName("roles")]
        public ICollection<RoleDto> Roles { get; set; }
    }
}
