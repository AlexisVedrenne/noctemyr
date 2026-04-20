using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Media
{
    public class CreateFolderDto
    {
        [JsonPropertyName("entityId")]
        public Guid EntityId { get; set; }
        [JsonPropertyName("entityType")]
        public string EntityType { get; set; }
        [JsonPropertyName("name")]
        public string Name { get; set; }
        [JsonPropertyName("parentId")]
        public Guid? ParentId { get; set; }
    }
}
