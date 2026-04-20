using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.UserRepo
{
    public class UserRepository : IUserRepository
    {
        private readonly NoctarisContext _context;

        public UserRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<User?> GetByPseudoAsync(string pseudo)
        {
            try
            {
                return await _context.Users
                    .Include(u => u.Roles)
                    .SingleOrDefaultAsync(u => u.Pseudo == pseudo);
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la récupération par pseudo.", e);
            }
        }

        public async Task<User?> GetByEmailAsync(string email)
        {
            try
            {
                return await _context.Users.SingleOrDefaultAsync(u => u.Email == email);
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la récupération par email.", e);
            }
        }

        public async Task AddUserAsync(User user)
        {
            try
            {
                _context.Users.Add(user);
                await _context.SaveChangesAsync();
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de l'ajout de l'utilisateur.", e);
            }
        }

        public async Task<User?> GetByIdAsync(Guid id)
        {
            try
            {
                return await _context.Users
                    .Include(u => u.Roles)
                    .SingleOrDefaultAsync(u => u.Id == id);
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la récupération par id.", e);
            }
        }

        public async Task UpdateUserAsync(User user)
        {
            try
            {
                user.UpdatedAt = DateTime.UtcNow;
                _context.Users.Update(user);
                await _context.SaveChangesAsync();
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la mise à jour de l'utilisateur.", e);
            }
        }

        public async Task<ICollection<User>> GetAllAsync()
        {
            try
            {
                return await _context.Users
                    .Include(u => u.Roles)
                    .OrderBy(u => u.CreatedAt)
                    .ToListAsync();
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la récupération des utilisateurs.", e);
            }
        }

        public async Task DeleteUserAsync(User user)
        {
            try
            {
                _context.Users.Remove(user);
                await _context.SaveChangesAsync();
            }
            catch (Exception e)
            {
                throw new Exception("Erreur lors de la suppression de l'utilisateur.", e);
            }
        }
    }
}
