using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class LoginDto
    {
        [Required]
        [JsonPropertyName("pseudo")]
        public string Pseudo {  get; set; }
        [Required]
        [JsonPropertyName("password")]
        public string Password { get; set; }
    }
}
