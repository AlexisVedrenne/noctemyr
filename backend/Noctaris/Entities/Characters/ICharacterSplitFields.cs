namespace Noctaris.Entities
{
    /// <summary>
    /// Fields of a shared character that a campaign keeps apart when it turns its sync off
    /// (CampaignCharacter.IsSynced = false): sheet, token look, vision, light, display, token modes.
    /// Identity and lore (name, type, portrait, owner, IsLore) are never split.
    /// Implemented by the character (reference version), its campaign links (copies) and the DTOs.
    /// </summary>
    public interface ICharacterSplitFields
    {
        string? SheetData { get; set; }
        Guid? TokenMediaFileId { get; set; }
        Guid? WardrobeFolderId { get; set; }
        double TokenWidthCells { get; set; }
        double TokenHeightCells { get; set; }
        double TokenScaleRatio { get; set; }
        double TokenOpacity { get; set; }
        bool VisionEnabled { get; set; }
        double VisionRangeMeters { get; set; }
        double VisionAngleDeg { get; set; }
        string VisionMode { get; set; }
        bool LightEnabled { get; set; }
        double LightRangeMeters { get; set; }
        double LightAttenuationMeters { get; set; }
        double LightAngleDeg { get; set; }
        string LightColorHex { get; set; }
        double LightIntensity { get; set; }
        string LightAnimation { get; set; }
        double LightAnimationSpeed { get; set; }
        double LightAnimationIntensity { get; set; }
        double LightVisibilityRange { get; set; }
        bool HideNameForPlayers { get; set; }
        bool IsBoss { get; set; }
        bool TokensShareSheet { get; set; }
        bool TokensShareInventory { get; set; }
    }

    public static class CharacterSplitFields
    {
        /// <summary>Copies every splittable field. The single list: a new splittable field goes here.</summary>
        public static void Copy(ICharacterSplitFields from, ICharacterSplitFields to)
        {
            to.SheetData = from.SheetData;
            to.TokenMediaFileId = from.TokenMediaFileId;
            to.WardrobeFolderId = from.WardrobeFolderId;
            to.TokenWidthCells = from.TokenWidthCells;
            to.TokenHeightCells = from.TokenHeightCells;
            to.TokenScaleRatio = from.TokenScaleRatio;
            to.TokenOpacity = from.TokenOpacity;
            to.VisionEnabled = from.VisionEnabled;
            to.VisionRangeMeters = from.VisionRangeMeters;
            to.VisionAngleDeg = from.VisionAngleDeg;
            to.VisionMode = from.VisionMode;
            to.LightEnabled = from.LightEnabled;
            to.LightRangeMeters = from.LightRangeMeters;
            to.LightAttenuationMeters = from.LightAttenuationMeters;
            to.LightAngleDeg = from.LightAngleDeg;
            to.LightColorHex = from.LightColorHex;
            to.LightIntensity = from.LightIntensity;
            to.LightAnimation = from.LightAnimation;
            to.LightAnimationSpeed = from.LightAnimationSpeed;
            to.LightAnimationIntensity = from.LightAnimationIntensity;
            to.LightVisibilityRange = from.LightVisibilityRange;
            to.HideNameForPlayers = from.HideNameForPlayers;
            to.IsBoss = from.IsBoss;
            to.TokensShareSheet = from.TokensShareSheet;
            to.TokensShareInventory = from.TokensShareInventory;
        }
    }
}
