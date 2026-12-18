namespace Noctaris.Entities
{
    /// <summary>
    /// A character taking part in a campaign other than its origin (<see cref="Character.Campaign"/>).
    /// One character, never copied: identity and lore always stay on <see cref="Character"/>.
    /// While <see cref="IsSynced"/> is false, this campaign uses its own copy of the splittable
    /// fields below (sheet, token look, vision, light...) and its own inventory items.
    /// </summary>
    public class CampaignCharacter : ICharacterSplitFields
    {
        public Guid Id { get; set; }

        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;

        public Guid CharacterId { get; set; }
        public Character Character { get; set; } = null!;

        // Folder of the Actors panel in this campaign (the origin uses Character.FolderId).
        public Guid? FolderId { get; set; }
        public CharacterFolder? Folder { get; set; }

        public DateTime AddedAt { get; set; } = DateTime.UtcNow;

        // true = this campaign uses the character's own values (shared with the origin).
        // false = it uses the copy below, filled when the sync was turned off.
        public bool IsSynced { get; set; } = true;

        // ── Copy of the splittable fields (read only while IsSynced is false) ──

        public string? SheetData { get; set; }

        public Guid? TokenMediaFileId { get; set; }
        public Guid? WardrobeFolderId { get; set; }

        public double TokenWidthCells { get; set; } = 1;
        public double TokenHeightCells { get; set; } = 1;
        public double TokenScaleRatio { get; set; } = 1;
        public double TokenOpacity { get; set; } = 1;

        public bool VisionEnabled { get; set; } = false;
        public double VisionRangeMeters { get; set; } = 0;
        public double VisionAngleDeg { get; set; } = 360;
        public string VisionMode { get; set; } = "basic";

        public bool LightEnabled { get; set; } = false;
        public double LightRangeMeters { get; set; } = 0;
        public double LightAttenuationMeters { get; set; } = 0;
        public double LightAngleDeg { get; set; } = 360;
        public string LightColorHex { get; set; } = "#ffffff";
        public double LightIntensity { get; set; } = 1;
        public string LightAnimation { get; set; } = "none";
        public double LightAnimationSpeed { get; set; } = 0.5;
        public double LightAnimationIntensity { get; set; } = 0.5;
        public double LightVisibilityRange { get; set; } = 0;

        public bool HideNameForPlayers { get; set; } = false;
        public bool IsBoss { get; set; } = false;

        public bool TokensShareSheet { get; set; } = true;
        public bool TokensShareInventory { get; set; } = true;

        // Items of this campaign's own inventory (only while IsSynced is false).
        public ICollection<InventoryItem>? InventoryItems { get; set; } = new List<InventoryItem>();
    }
}
