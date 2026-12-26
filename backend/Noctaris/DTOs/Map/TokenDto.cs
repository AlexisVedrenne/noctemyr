using Noctaris.DTOs.Condition;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class TokenDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }
        [JsonPropertyName("positionX")]
        public float PositionX { get; set; }
        [JsonPropertyName("positionY")]
        public float PositionY { get; set; }
        [JsonPropertyName("rotation")]
        public float Rotation { get; set; }
        [JsonPropertyName("stageId")]
        public Guid StageId { get; set; }
        [JsonPropertyName("stage")]
        public MapStageTokenDto? Stage { get; set; }
        public CharacterTokenDto? Character { get; set; }
        // Fiche propre au token ; null = utiliser Character.SheetData.
        [JsonPropertyName("sheetData")]
        public string? SheetData { get; set; }
        [JsonPropertyName("conditions")]
        public ICollection<TokenConditionDto> Conditions { get; set; } = new List<TokenConditionDto>();
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }

        /// <summary>Copy with another view of its character (players' view of a hidden name).</summary>
        public TokenDto WithCharacter(CharacterTokenDto character)
        {
            var copy = (TokenDto)MemberwiseClone();
            copy.Character = character;
            return copy;
        }
    }
}
