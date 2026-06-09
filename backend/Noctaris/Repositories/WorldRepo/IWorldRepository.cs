using Noctaris.Entities;

namespace Noctaris.Repositories.WorldRepo
{
    public interface IWorldRepository
    {
        Task<World?> FetchWorldByIdAsync(Guid id);
        Task<Guid> CreateWorldAsync(World world);
        Task<ICollection<World>> FetchAllByIdUserAsync(Guid id);
        Task<ICollection<World>> FetchAllSharedByIdUserAsync(Guid userId);
        Task UpdateWorldAsync(World world);
        Task DeleteWorldAsync(Guid id);
        Task<ICollection<User>> FetchWorldPlayerAsync(Guid idWorld);
        Task<bool> IsWorldAccessibleAsync(Guid worldId, Guid userId);
    }
}
