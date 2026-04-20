using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Admin
{
    public class AdminUpdateUserDto
    {
        [JsonPropertyName("roleIds")]
        public List<Guid> RoleIds { get; set; } = [];

        [JsonPropertyName("isEnabled")]
        public bool IsEnabled { get; set; } = true;
    }
}
