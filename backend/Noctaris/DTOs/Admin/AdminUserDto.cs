using Noctaris.DTOs.User;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Admin
{
    public class AdminUserDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("pseudo")]
        public string Pseudo { get; set; } = string.Empty;

        [JsonPropertyName("firstName")]
        public string FirstName { get; set; } = string.Empty;

        [JsonPropertyName("lastName")]
        public string LastName { get; set; } = string.Empty;

        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;

        [JsonPropertyName("roles")]
        public ICollection<RoleDto> Roles { get; set; } = [];

        [JsonPropertyName("isEnabled")]
        public bool IsEnabled { get; set; }

        [JsonPropertyName("lastLogin")]
        public DateTime? LastLogin { get; set; }

        [JsonPropertyName("ownedWorlds")]
        public int OwnedWorlds { get; set; }

        [JsonPropertyName("ownedCampaigns")]
        public int OwnedCampaigns { get; set; }

        /// <summary>Characters of other players in this user's campaigns (deleted with the account).</summary>
        [JsonPropertyName("otherPlayersCharacters")]
        public int OtherPlayersCharacters { get; set; }

        [JsonPropertyName("storageUsedBytes")]
        public long StorageUsedBytes { get; set; }

        /// <summary>Limit of this account in MB (0 = none); null = the instance's limit.</summary>
        [JsonPropertyName("storageLimitMb")]
        public int? StorageLimitMb { get; set; }

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
