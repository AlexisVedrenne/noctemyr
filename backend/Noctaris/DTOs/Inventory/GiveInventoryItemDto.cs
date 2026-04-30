using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Inventory
{
    public class GiveInventoryItemDto
    {
        [JsonPropertyName("targetCharacterId")]
        public Guid TargetCharacterId { get; set; }
    }
}
