namespace Noctaris.Entities
{
    public class InventoryItem
    {
        public Guid Id { get; set; }
        public Guid CharacterId { get; set; }
        public Character Character { get; set; } = null!;
        // Null = inventaire du personnage. Renseigné = inventaire propre à ce token
        // (seulement quand Character.TokensShareInventory = false).
        public Guid? TokenId { get; set; }
        public Token? Token { get; set; }
        // Set = inventory of a campaign that turned off the sync of a shared character
        // (CampaignCharacter.IsSynced = false). Null = the character's own inventory.
        public Guid? CampaignCharacterId { get; set; }
        public CampaignCharacter? CampaignCharacter { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int Quantity { get; set; } = 1;
        public Guid? ImageMediaFileId { get; set; }
        public MediaFile? ImageMediaFile { get; set; }
        public Guid? SourcePinId { get; set; }
        public MapPin? SourcePin { get; set; }
        public string? SourcePinType { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
