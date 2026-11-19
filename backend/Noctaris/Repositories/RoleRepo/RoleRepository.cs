using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.RoleRepo
{
    public class RoleRepository : IRoleRepository
    {
        private readonly NoctarisContext _context;

        public RoleRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<Role>> GetAllRolesAsync()
        {
            return await _context.Roles.ToListAsync();
        }

        public async Task<ICollection<Role>> GetAllRolesByIdAsync(IEnumerable<Guid> roleIds)
        {
            if (roleIds == null || !roleIds.Any())
                return new List<Role>();

            return await _context.Roles
                                 .Where(r => roleIds.Contains(r.Id))
                                 .ToListAsync();
        }

        public async Task<Role?> GetByNameAsync(string name)
        {
            return await _context.Roles.FirstOrDefaultAsync(r => r.Name == name);
        }

    }

}
