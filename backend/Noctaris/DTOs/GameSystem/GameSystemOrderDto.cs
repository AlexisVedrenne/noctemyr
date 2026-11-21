using System.Text.Json.Serialization;

namespace Noctaris.DTOs.GameSystem
{
    /// <summary>Every game system id, in the wanted order (PUT /gamesystems/order).</summary>
    public class GameSystemOrderDto
    {
        [JsonPropertyName("ids")]
        public List<Guid> Ids { get; set; } = [];
    }
}
