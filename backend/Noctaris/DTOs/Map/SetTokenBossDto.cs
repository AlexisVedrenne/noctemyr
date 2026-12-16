using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class SetTokenBossDto
    {
        [JsonPropertyName("isBoss")]
        public bool IsBoss { get; set; }
    }
}
