using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.PasswordResetRepo
{
    public class PasswordResetRepository : IPasswordResetRepository
    {
        private readonly NoctarisContext _context;

        public PasswordResetRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task ReplaceTokenAsync(PasswordResetToken token)
        {
            var oldTokens = await _context.PasswordResetTokens
                .Where(t => t.UserId == token.UserId && !t.Used)
                .ToListAsync();
            oldTokens.ForEach(t => t.Used = true);

            _context.PasswordResetTokens.Add(token);
            await _context.SaveChangesAsync();
        }

        public async Task<User?> ConsumeTokenAsync(string token)
        {
            var updated = await _context.PasswordResetTokens
                .Where(t => t.Token == token && !t.Used && t.ExpiresAt > DateTime.UtcNow)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.Used, true));
            if (updated == 0) return null;

            return await _context.PasswordResetTokens
                .Where(t => t.Token == token)
                .Select(t => t.User)
                .FirstOrDefaultAsync();
        }

        public Task<bool> IsTokenValidAsync(string token) =>
            _context.PasswordResetTokens.AnyAsync(t => t.Token == token && !t.Used && t.ExpiresAt > DateTime.UtcNow);
    }
}
