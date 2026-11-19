using Noctaris.Entities;

namespace Noctaris.Repositories.RoleRepo
{
    public interface IRoleRepository
    {
        Task<ICollection<Role?>> GetAllRolesAsync();
        Task<ICollection<Role>> GetAllRolesByIdAsync(IEnumerable<Guid> roleIds);
        Task<Role?> GetByNameAsync(string name);
    }
}
