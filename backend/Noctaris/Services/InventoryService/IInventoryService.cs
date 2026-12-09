using Noctaris.DTOs.Inventory;
using Noctaris.Entities;

namespace Noctaris.Services.InventoryService
{
    public interface IInventoryService
    {
        Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId, Guid? tokenId);
        Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid? tokenId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task<InventoryItemDto> UpdateItemAsync(Guid characterId, Guid itemId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task DeleteItemAsync(Guid characterId, Guid itemId, Guid requesterId, string? clientId);
        Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, GiveInventoryItemDto dto, Guid requesterId, string? clientId);
        Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid? tokenId, Guid pinId, Guid requesterId, string? clientId);
        Task CopyTemplateToTokensAsync(Character character, IEnumerable<Guid> tokenIds);
        Task ApplyShareModeAsync(Character character);
    }
}
