using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Media
{
    public class CreateFolderDto
    {
        [JsonPropertyName("entityId")]
        public Guid EntityId { get; set; }
        [JsonPropertyName("entityType")]
        public string EntityType { get; set; }
        [Required]
        [StringLength(255, MinimumLength = 1)]
        [JsonPropertyName("name")]
        public string Name { get; set; }
        [JsonPropertyName("parentId")]
        public Guid? ParentId { get; set; }
    }
}
