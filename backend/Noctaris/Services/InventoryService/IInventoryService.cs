using Noctaris.DTOs.Inventory;
using Noctaris.Entities;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.InventoryService
{
    public interface IInventoryService
    {
        // campaignId = campaign of the action (shared character: its version's inventory); null = origin.
        Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId, Guid? tokenId, Guid? campaignId);
        Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid? tokenId, Guid? campaignId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task<InventoryItemDto> UpdateItemAsync(Guid characterId, Guid itemId, Guid? campaignId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task DeleteItemAsync(Guid characterId, Guid itemId, Guid? campaignId, Guid requesterId, string? clientId);
        Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, Guid campaignId, GiveInventoryItemDto dto, Guid requesterId, string? clientId);
        Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid? tokenId, Guid campaignId, Guid pinId, Guid requesterId, string? clientId);
        Task CopyTemplateToTokensAsync(CharacterVersion version, IEnumerable<Guid> tokenIds);
        Task ApplyShareModeAsync(CharacterVersion version);
        Task CopyReferenceToLinkAsync(Character character, CampaignCharacter link);
        Task DropLinkItemsAsync(CampaignCharacter link);
        Task AlignCampaignTokensAsync(CharacterVersion version, IReadOnlyCollection<Guid> tokenIds);
    }
}
