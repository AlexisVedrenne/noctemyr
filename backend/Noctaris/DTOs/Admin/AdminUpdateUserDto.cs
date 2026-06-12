using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Admin
{
    public class AdminUpdateUserDto
    {
        [JsonPropertyName("pseudo")]
        public string Pseudo { get; set; } = string.Empty;

        [JsonPropertyName("firstName")]
        public string FirstName { get; set; } = string.Empty;

        [JsonPropertyName("lastName")]
        public string LastName { get; set; } = string.Empty;

        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;

        [JsonPropertyName("roleIds")]
        public List<Guid> RoleIds { get; set; } = [];

        [JsonPropertyName("isEnabled")]
        public bool IsEnabled { get; set; } = true;
    }
}
