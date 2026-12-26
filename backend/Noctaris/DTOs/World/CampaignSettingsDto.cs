using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CampaignSettingsDto
    {
        [JsonPropertyName("permissions")]
        public CampaignPermissionsSettings Permissions { get; set; } = new();

        [JsonPropertyName("combat")]
        public CampaignCombatSettings Combat { get; set; } = new();

        [JsonPropertyName("gameplay")]
        public CampaignGameplaySettings Gameplay { get; set; } = new();
    }

    public class CampaignPermissionsSettings
    {
        [JsonPropertyName("playersCanMoveTokens")]
        public bool PlayersCanMoveTokens { get; set; } = true;

        [JsonPropertyName("playersCanRollDice")]
        public bool PlayersCanRollDice { get; set; } = true;

        [JsonPropertyName("playersCanEditCharacters")]
        public bool PlayersCanEditCharacters { get; set; } = false;
    }

    public class CampaignCombatSettings
    {
        [JsonPropertyName("initiativeMode")]
        public string InitiativeMode { get; set; } = "auto";

        [JsonPropertyName("showHpToPlayers")]
        public bool ShowHpToPlayers { get; set; } = true;

        /// <summary>Whether a player sees the Defense of the GM's character they target.</summary>
        [JsonPropertyName("showDefenseToPlayers")]
        public bool ShowDefenseToPlayers { get; set; } = true;
    }

    public class CampaignGameplaySettings
    {
        [JsonPropertyName("tokenSnapEnabled")]
        public bool TokenSnapEnabled { get; set; } = true;
    }
}
