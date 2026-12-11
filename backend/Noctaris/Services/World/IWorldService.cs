using Noctaris.DTOs.User;
using Noctaris.DTOs.World;

namespace Noctaris.Services.WorldService
{
    public interface IWorldService
    {
        Task<WorldDto> FetchWorldById(Guid id, Guid userId);
        Task<Guid> CreateWorld(WorldDto worldDto, Guid ownerId);
        Task<Object> FetchAllByIdUser(Guid id);
        Task UpdateWorld(WorldDto worldDto, Guid userId);
        Task DeleteWorld(Guid id, Guid userId);
        Task<ICollection<OwnerDto>> FetchWorldPlayerAsync(Guid idWorld, Guid userId);
    }
}
