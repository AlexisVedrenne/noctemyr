using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    /// <summary>
    /// What a player gets instead of the sheet of a GM's character. Its presence says the sheet is hidden.
    /// </summary>
    public class PublicSheetDto
    {
        /// <summary>Defense, for the player who targets it; null when the campaign hides it or no sheet was saved.</summary>
        [JsonPropertyName("defense")]
        public int? Defense { get; set; }

        /// <summary>Boss only: share of the HP left (0 to 100) for its bar, never the numbers.</summary>
        [JsonPropertyName("hpPercent")]
        public int? HpPercent { get; set; }
    }
}
