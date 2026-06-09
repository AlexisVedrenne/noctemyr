using Noctaris.DTOs.User;
using Noctaris.DTOs.World;

namespace Noctaris.Services.WorldService
{
    public interface IWorldService
    {
        Task<WorldDto> FetchWorldById(Guid id, Guid userId);
        Task<Guid> CreateWorld(WorldDto worldDto);
        Task<Object> FetchAllByIdUser(Guid id);
        Task UpdateWorld(WorldDto worldDto);
        Task DeleteWorld(Guid id, Guid userId);
        Task<ICollection<UserDto>> FetchWorldPlayerAsync(Guid idWorld, Guid userId);
    }
}
