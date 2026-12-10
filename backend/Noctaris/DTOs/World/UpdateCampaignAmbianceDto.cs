using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class UpdateCampaignAmbianceDto
    {
        /// <summary>Catalogue key; null = the game system's ambiance.</summary>
        [JsonPropertyName("ambianceKey")]
        public string? AmbianceKey { get; set; }
    }
}
