using Noctaris.Entities;

namespace Noctaris.Repositories.InventoryRepo
{
    public interface IInventoryRepository
    {
        Task<ICollection<InventoryItem>> GetByCharacterAsync(Guid characterId);
        Task<InventoryItem?> GetByIdAsync(Guid id);
        Task<InventoryItem> CreateAsync(InventoryItem item);
        Task UpdateAsync(InventoryItem item);
        Task DeleteAsync(InventoryItem item);
    }
}
