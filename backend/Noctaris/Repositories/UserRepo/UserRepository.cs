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
            // Emails are stored lowercase; compare the same way (older rows may still have capitals).
            var normalized = (email ?? string.Empty).Trim().ToLowerInvariant();
            if (normalized.Length == 0) return null;
            return await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalized);
        }

        public async Task AddUserAsync(User user, bool english)
        {
            _context.Users.Add(user);
            _context.CharacterTypes.AddRange(CharacterType.DefaultsFor(user, english));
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

        public async Task<List<Guid>> GetIdsByEmailDomainAsync(string domain, DateTime createdBefore)
        {
            return await _context.Users
                .Where(u => u.Email.EndsWith(domain) && u.CreatedAt < createdBefore)
                .Select(u => u.Id)
                .ToListAsync();
        }

        public async Task<bool> AnyUserAsync()
        {
            return await _context.Users.AnyAsync();
        }

        public async Task<bool?> IsEnabledAsync(Guid id)
        {
            return await _context.Users
                .Where(u => u.Id == id)
                .Select(u => (bool?)u.IsEnabled)
                .SingleOrDefaultAsync();
        }

        public async Task SetLastLoginAsync(Guid id, DateTime at)
        {
            await _context.Users
                .Where(u => u.Id == id)
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.LastLogin, at));
        }

        public async Task<Dictionary<Guid, UserOwnershipCounts>> GetOwnershipCountsAsync(Guid? userId = null)
        {
            var worlds = await _context.Worlds
                .Where(w => userId == null || w.Owner.Id == userId)
                .GroupBy(w => w.Owner.Id)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);
            var campaigns = await _context.Campaigns
                .Where(c => userId == null || c.World.Owner.Id == userId)
                .GroupBy(c => c.World.Owner.Id)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);
            // Characters of other players living in this user's campaigns: deleted with them.
            var others = await _context.Characters
                .Where(c => c.Owner != null && c.Owner.Id != c.Campaign.World.Owner.Id)
                .Where(c => userId == null || c.Campaign.World.Owner.Id == userId)
                .GroupBy(c => c.Campaign.World.Owner.Id)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            return worlds.Keys.ToDictionary(
                id => id,
                id => new UserOwnershipCounts(
                    worlds[id],
                    campaigns.GetValueOrDefault(id),
                    others.GetValueOrDefault(id)));
        }

        public async Task<bool> CreateFirstUserAsync(User user, bool english)
        {
            await using var tx = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
            if (await _context.Users.AnyAsync())
                return false;

            _context.Users.Add(user);
            _context.CharacterTypes.AddRange(CharacterType.DefaultsFor(user, english));
            try
            {
                await _context.SaveChangesAsync();
                await tx.CommitAsync();
                return true;
            }
            catch (Exception ex) when (ex is DbUpdateException
                || ex is Npgsql.PostgresException { SqlState: Npgsql.PostgresErrorCodes.SerializationFailure })
            {
                // A concurrent bootstrap won the race: not an error, just "users exist now".
                _context.Entry(user).State = EntityState.Detached;
                return false;
            }
        }
    }
}
