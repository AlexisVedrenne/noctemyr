using Noctaris.DTOs.Inventory;

namespace Noctaris.Services.InventoryService
{
    public interface IInventoryService
    {
        Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId);
        Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task<InventoryItemDto> UpdateItemAsync(Guid characterId, Guid itemId, Guid requesterId, CreateInventoryItemDto dto, string? clientId);
        Task DeleteItemAsync(Guid characterId, Guid itemId, Guid requesterId, string? clientId);
        Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, Guid targetCharacterId, Guid requesterId, string? clientId);
        Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid pinId, Guid requesterId, string? clientId);
    }
}
