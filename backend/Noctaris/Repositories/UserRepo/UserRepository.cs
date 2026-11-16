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
            return await _context.Users
                .Include(u => u.Roles)
                .SingleOrDefaultAsync(u => u.Pseudo == pseudo);
        }

        public async Task<User?> GetByEmailAsync(string email)
        {
            return await _context.Users.SingleOrDefaultAsync(u => u.Email == email);
        }

        public async Task AddUserAsync(User user)
        {
            _context.Users.Add(user);
            await _context.SaveChangesAsync();
        }

        public async Task<User?> GetByIdAsync(Guid id)
        {
            return await _context.Users
                .Include(u => u.Roles)
                .SingleOrDefaultAsync(u => u.Id == id);
        }

        public async Task UpdateUserAsync(User user)
        {
            user.UpdatedAt = DateTime.UtcNow;
            _context.Users.Update(user);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<User>> GetAllAsync()
        {
            return await _context.Users
                .Include(u => u.Roles)
                .OrderBy(u => u.CreatedAt)
                .ToListAsync();
        }

        public async Task DeleteUserAsync(User user)
        {
            _context.Users.Remove(user);
            await _context.SaveChangesAsync();
        }
    }
}
