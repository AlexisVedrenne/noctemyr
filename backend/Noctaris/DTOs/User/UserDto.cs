using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.User
{
    public class UserDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("pseudo")]
        public string? Pseudo { get; set; }
        [JsonPropertyName("firstName")]
        public string? FirstName { get; set; }
        [JsonPropertyName("lastName")]
        public string? LastName { get; set; }
        [JsonPropertyName("email")]
        public string? Email { get; set; }
        [JsonPropertyName("roles")]
        public ICollection<RoleDto>? Roles { get; set; }
        [JsonPropertyName("worlds")]
        public ICollection<WorldDto>? Worlds { get; set; }
        [JsonPropertyName("campaigns")]
        public ICollection<CampaignDto>? Campaigns { get; set; }
        [JsonPropertyName("characters")]
        public ICollection<CharacterDto>? Characters { get; set; }
        [JsonPropertyName("picture")]
        public MediaFileDto? Picture { get; set; }

        // --- Dates ---
        [JsonPropertyName("lastLogin")]
        public DateTime LastLogin { get; set; }
    }
}
