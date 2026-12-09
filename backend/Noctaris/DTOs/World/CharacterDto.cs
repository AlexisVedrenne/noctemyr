using Noctaris.DTOs.Map;
using Noctaris.DTOs.User;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class CharacterDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        // Informations générales
        [JsonPropertyName("name")]
        public string Name { get; set; } = string.Empty;

        [JsonPropertyName("type")]
        public CharacterTypeDto? Type { get; set; }

        [JsonPropertyName("inventory")]
        public string? Inventory { get; set; } = string.Empty;

        // Relations
        // Public identity only (id, pseudo, names): this DTO reaches every member of the campaign.
        [JsonPropertyName("owner")]
        public OwnerDto? Owner { get; set; }

        [JsonPropertyName("campaign")]
        public CampaignDto? Campaign { get; set; }

        [JsonPropertyName("tokens")]
        public ICollection<TokenDto>? Tokens { get; set; }

        // Médias
        [JsonPropertyName("mediaFileId")]
        public Guid? MediaFileId { get; set; }

        [JsonPropertyName("tokenMediaFileId")]
        public Guid? TokenMediaFileId { get; set; }

        [JsonPropertyName("wardrobeFolderId")]
        public Guid? WardrobeFolderId { get; set; }

        // Apparence du jeton
        [JsonPropertyName("tokenWidthCells")]
        public double TokenWidthCells { get; set; } = 1;

        [JsonPropertyName("tokenHeightCells")]
        public double TokenHeightCells { get; set; } = 1;

        [JsonPropertyName("tokenScaleRatio")]
        public double TokenScaleRatio { get; set; } = 1;

        [JsonPropertyName("tokenOpacity")]
        public double TokenOpacity { get; set; } = 1;

        // Vision
        [JsonPropertyName("visionEnabled")]
        public bool VisionEnabled { get; set; } = false;

        [JsonPropertyName("visionRangeMeters")]
        public double VisionRangeMeters { get; set; } = 0;

        [JsonPropertyName("visionAngleDeg")]
        public double VisionAngleDeg { get; set; } = 360;

        [JsonPropertyName("visionMode")]
        public string VisionMode { get; set; } = "basic";

        // Lumière
        [JsonPropertyName("lightEnabled")]
        public bool LightEnabled { get; set; } = false;

        [JsonPropertyName("lightRangeMeters")]
        public double LightRangeMeters { get; set; } = 0;

        [JsonPropertyName("lightAttenuationMeters")]
        public double LightAttenuationMeters { get; set; } = 0;

        [JsonPropertyName("lightAngleDeg")]
        public double LightAngleDeg { get; set; } = 360;

        [JsonPropertyName("lightColorHex")]
        public string LightColorHex { get; set; } = "#ffffff";

        [JsonPropertyName("lightIntensity")]
        public double LightIntensity { get; set; } = 1;

        [JsonPropertyName("lightAnimation")]
        public string LightAnimation { get; set; } = "none";

        [JsonPropertyName("lightVisibilityRange")]
        public double LightVisibilityRange { get; set; } = 0;

        // Lore
        [JsonPropertyName("isLore")]
        public bool IsLore { get; set; } = false;

        // Affichage
        [JsonPropertyName("hideNameForPlayers")]
        public bool HideNameForPlayers { get; set; } = false;

        // Organisation
        [JsonPropertyName("folderId")]
        public Guid? FolderId { get; set; }

        // Fiche de personnage
        [JsonPropertyName("sheetData")]
        public string? SheetData { get; set; }

        // Null en entrée = inchangé (anciens clients qui n'envoient pas le champ).
        [JsonPropertyName("tokensShareSheet")]
        public bool? TokensShareSheet { get; set; }

        // Null en entrée = inchangé. false = chaque token a son propre inventaire.
        [JsonPropertyName("tokensShareInventory")]
        public bool? TokensShareInventory { get; set; }

        // Métadonnées
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

}
