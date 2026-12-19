using System.Text.Json.Serialization;

namespace Noctaris.DTOs.User
{
    public class RoleDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;
        /// <summary>Never null: a role without description is sent as "" (the front required a string; null broke sign-in).</summary>
        [JsonPropertyName("description")]
        public string Description { get; set; } = string.Empty;
    }
}
