using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class SetCharacterSyncDto
    {
        [JsonPropertyName("isSynced")]
        public bool IsSynced { get; set; }
    }
}
