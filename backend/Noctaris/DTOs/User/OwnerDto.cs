using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.User
{
    public class OwnerDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("pseudo")]
        public string? Pseudo { get; set; }
        [JsonPropertyName("firstName")]
        public string? FirstName { get; set; }
        [JsonPropertyName("lastName")]
        public string? LastName { get; set; }
        [JsonPropertyName("picture")]
        public MediaFileDto? Picture { get; set; }
    }
    
}
