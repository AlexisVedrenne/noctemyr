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
        // Output only: players' view of the token's own sheet; null = Character.PublicSheet applies.
        [JsonPropertyName("publicSheet")]
        public PublicSheetDto? PublicSheet { get; set; }
        // Output only, players: number of this token when its character has several on the level ("Goblin 2"); the GM's
        // screen has them all and counts itself.
        [JsonPropertyName("labelNumber")]
        public int? LabelNumber { get; set; }
        [JsonPropertyName("conditions")]
        public ICollection<TokenConditionDto> Conditions { get; set; } = new List<TokenConditionDto>();
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; }
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }

        /// <summary>Copy for the players: their view of the character, no sheet (PlayersViews).</summary>
        public TokenDto ForPlayers(CharacterTokenDto character, PublicSheetDto? publicSheet)
        {
            var copy = (TokenDto)MemberwiseClone();
            copy.Character = character;
            copy.SheetData = null;
            copy.PublicSheet = publicSheet;
            return copy;
        }

        public TokenDto Numbered(int? number)
        {
            if (number == LabelNumber) return this;
            var copy = (TokenDto)MemberwiseClone();
            copy.LabelNumber = number;
            return copy;
        }
    }
}
