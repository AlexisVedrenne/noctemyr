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
            try
            {
                return await _context.Roles.ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des rôles.", ex);
            }
        }

        public async Task<ICollection<Role>> GetAllRolesByIdAsync(IEnumerable<Guid> roleIds)
        {
            try
            {
                if (roleIds == null || !roleIds.Any())
                    return new List<Role>();

                return await _context.Roles
                                     .Where(r => roleIds.Contains(r.Id))
                                     .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des rôles.", ex);
            }
        }

    }

}
