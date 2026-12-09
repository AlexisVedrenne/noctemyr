using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Inventory
{
    public class InventoryItemDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("characterId")]
        public Guid CharacterId { get; set; }

        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("quantity")]
        public int Quantity { get; set; } = 1;

        [JsonPropertyName("imageMediaFileId")]
        public Guid? ImageMediaFileId { get; set; }

        // Null = the character's inventory; set = this token's own inventory.
        [JsonPropertyName("tokenId")]
        public Guid? TokenId { get; set; }

        [JsonPropertyName("sourcePinId")]
        public Guid? SourcePinId { get; set; }

        [JsonPropertyName("sourcePinType")]
        public string? SourcePinType { get; set; }

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
    }
}
