using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Inventory
{
    public class CreateInventoryItemDto
    {
        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("quantity")]
        public int Quantity { get; set; } = 1;

        [JsonPropertyName("imageMediaFileId")]
        public Guid? ImageMediaFileId { get; set; }

        [JsonPropertyName("sourcePinId")]
        public Guid? SourcePinId { get; set; }
    }
}
