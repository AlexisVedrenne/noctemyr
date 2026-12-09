using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Inventory
{
    public class GiveInventoryItemDto
    {
        [JsonPropertyName("targetCharacterId")]
        public Guid TargetCharacterId { get; set; }

        // The token clicked: its own inventory when its character's tokens do not share one.
        [JsonPropertyName("targetTokenId")]
        public Guid? TargetTokenId { get; set; }

        // How many of the stack; null = all of it.
        [JsonPropertyName("quantity")]
        public int? Quantity { get; set; }
    }
}
