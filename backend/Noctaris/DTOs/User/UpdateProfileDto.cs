using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.User
{
    public class UpdateProfileDto
    {
        [Required]
        [JsonPropertyName("pseudo")]
        public string Pseudo { get; set; }

        [Required]
        [JsonPropertyName("firstName")]
        public string FirstName { get; set; }

        [Required]
        [JsonPropertyName("lastName")]
        public string LastName { get; set; }
    }
}
