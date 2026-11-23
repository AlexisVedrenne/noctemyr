using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class LoreArticleDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("worldId")]
        public Guid WorldId { get; set; }
        [JsonPropertyName("characterId")]
        public Guid? CharacterId { get; set; }
        [JsonPropertyName("characterName")]
        public string? CharacterName { get; set; }
        [JsonPropertyName("characterMediaFileId")]
        public Guid? CharacterMediaFileId { get; set; }

        [JsonPropertyName("authorId")]
        public Guid? AuthorId { get; set; }

        /// <summary>Whether the requesting user may edit or delete it.</summary>
        [JsonPropertyName("canEdit")]
        public bool CanEdit { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
        [JsonPropertyName("tags")]
        public string[] Tags { get; set; } = [];
        [JsonPropertyName("order")]
        public int Order { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
    }

    public class CreateLoreArticleDto
    {
        [JsonPropertyName("worldId")]
        public Guid WorldId { get; set; }
        [JsonPropertyName("characterId")]
        public Guid? CharacterId { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
        [JsonPropertyName("tags")]
        public string[] Tags { get; set; } = [];
        [JsonPropertyName("order")]
        public int Order { get; set; }
    }

    public class UpdateLoreArticleDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
        [JsonPropertyName("isPublic")]
        public bool IsPublic { get; set; }
        [JsonPropertyName("tags")]
        public string[] Tags { get; set; } = [];
        [JsonPropertyName("order")]
        public int Order { get; set; }
    }
}
