using Noctaris.Entities;

namespace Noctaris.Repositories.InventoryRepo
{
    public interface IInventoryRepository
    {
        /// <summary>Items of one inventory: the character's (tokenId null) or one token's own.</summary>
        Task<ICollection<InventoryItem>> GetByScopeAsync(Guid characterId, Guid? tokenId);
        /// <summary>Items held by the tokens of a character (not the character's own).</summary>
        Task<ICollection<InventoryItem>> GetTokenItemsByCharacterAsync(Guid characterId);
        Task<InventoryItem?> GetByIdAsync(Guid id);
        Task<InventoryItem> CreateAsync(InventoryItem item);
        Task CreateRangeAsync(ICollection<InventoryItem> items);
        Task UpdateAsync(InventoryItem item);
        Task DeleteAsync(InventoryItem item);
    }
}
