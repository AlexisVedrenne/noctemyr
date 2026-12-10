using Noctaris.DTOs.User;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    /// <summary>A campaign a shared character takes part in.</summary>
    public class CharacterCampaignDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        // The campaign it was created in (holds the reference version, its GM may delete it everywhere).
        [JsonPropertyName("isOrigin")]
        public bool IsOrigin { get; set; }
    }

    /// <summary>A character of the world that a GM may add to one of their campaigns.</summary>
    public class AvailableCharacterDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("type")]
        public CharacterTypeDto? Type { get; set; }

        [JsonPropertyName("mediaFileId")]
        public Guid? MediaFileId { get; set; }

        [JsonPropertyName("tokenMediaFileId")]
        public Guid? TokenMediaFileId { get; set; }

        [JsonPropertyName("owner")]
        public OwnerDto? Owner { get; set; }

        [JsonPropertyName("campaigns")]
        public List<CharacterCampaignDto> Campaigns { get; set; } = new();

        // Same game system as the target campaign: only these can be added (one shared sheet).
        [JsonPropertyName("sameGameSystem")]
        public bool SameGameSystem { get; set; }

        [JsonPropertyName("gameSystemKey")]
        public string GameSystemKey { get; set; } = string.Empty;

        // The owner is not a member of the target campaign: offer to add them as a player.
        [JsonPropertyName("ownerIsMember")]
        public bool OwnerIsMember { get; set; }
    }

    public class AddCharacterToCampaignDto
    {
        [JsonPropertyName("folderId")]
        public Guid? FolderId { get; set; }

        // The character's owner is not a member of the campaign: add them as a player too.
        [JsonPropertyName("addOwnerAsPlayer")]
        public bool AddOwnerAsPlayer { get; set; }
    }
}
