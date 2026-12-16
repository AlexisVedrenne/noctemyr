using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    /// <summary>Torch switch: turns the character's light on or off, nothing else.</summary>
    public class SetCharacterLightDto
    {
        [JsonPropertyName("enabled")]
        public bool Enabled { get; set; }
    }
}
