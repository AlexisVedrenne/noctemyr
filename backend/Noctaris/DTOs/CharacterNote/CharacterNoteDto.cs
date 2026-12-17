using System.Text.Json.Serialization;

namespace Noctaris.DTOs.CharacterNote
{
    public class CharacterNoteDto
    {
        [JsonPropertyName("id")] public Guid Id { get; set; }
        [JsonPropertyName("characterId")] public Guid CharacterId { get; set; }
        [JsonPropertyName("campaignId")] public Guid CampaignId { get; set; }
        [JsonPropertyName("authorId")] public Guid AuthorId { get; set; }
        [JsonPropertyName("authorPseudo")] public string AuthorPseudo { get; set; } = string.Empty;
        [JsonPropertyName("title")] public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")] public string Content { get; set; } = string.Empty;
        [JsonPropertyName("isShared")] public bool IsShared { get; set; }
        [JsonPropertyName("isPinned")] public bool IsPinned { get; set; }
        [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
        [JsonPropertyName("updatedAt")] public DateTime UpdatedAt { get; set; }
    }

    public class SaveCharacterNoteDto
    {
        [JsonPropertyName("title")] public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")] public string? Content { get; set; }
        [JsonPropertyName("isShared")] public bool IsShared { get; set; }
        [JsonPropertyName("isPinned")] public bool IsPinned { get; set; }
    }
}
