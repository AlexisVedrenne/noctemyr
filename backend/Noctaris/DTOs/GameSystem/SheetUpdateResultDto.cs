using System.Text.Json.Serialization;

namespace Noctaris.DTOs.GameSystem
{
    /// <summary>
    /// Result of PUT /api/character/{id}/sheet. TokenId is set when the patch went to the
    /// token's own sheet (character with TokensShareSheet = false), null when it went to the character.
    /// </summary>
    public class SheetUpdateResultDto
    {
        [JsonPropertyName("characterId")]
        public Guid CharacterId { get; set; }

        [JsonPropertyName("tokenId")]
        public Guid? TokenId { get; set; }

        [JsonPropertyName("sheetData")]
        public string? SheetData { get; set; }
    }
}
