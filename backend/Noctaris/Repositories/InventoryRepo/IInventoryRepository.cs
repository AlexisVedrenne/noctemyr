using Noctaris.Entities;

namespace Noctaris.Repositories.InventoryRepo
{
    public interface IInventoryRepository
    {
        /// <summary>Items of one inventory: the character's (both null), one token's own (tokenId) or a
        /// campaign's copy of a shared character (campaignCharacterId).</summary>
        Task<ICollection<InventoryItem>> GetByScopeAsync(Guid characterId, Guid? tokenId, Guid? campaignCharacterId);
        /// <summary>Items held by these tokens of a character (not the character's own).</summary>
        Task<ICollection<InventoryItem>> GetTokenItemsAsync(Guid characterId, IEnumerable<Guid> tokenIds);
        Task<InventoryItem?> GetByIdAsync(Guid id);
        Task<InventoryItem> CreateAsync(InventoryItem item);
        Task CreateRangeAsync(ICollection<InventoryItem> items);
        Task UpdateAsync(InventoryItem item);
        Task DeleteAsync(InventoryItem item);
    }
}
