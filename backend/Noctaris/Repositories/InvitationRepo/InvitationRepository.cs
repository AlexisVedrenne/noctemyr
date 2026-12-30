using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.InvitationRepo
{
    public class InvitationRepository : IInvitationRepository
    {
        private readonly NoctarisContext _context;

        public InvitationRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<Invitation>> FetchAllAsync()
        {
            return await _context.Invitations
                .Include(i => i.CreatedBy)
                .Where(i => i.CreatedById != null)
                .OrderByDescending(i => i.CreatedAt)
                .ToListAsync();
        }

        public async Task<Invitation?> FetchByIdAsync(Guid id)
        {
            return await _context.Invitations
                .Include(i => i.CreatedBy)
                .FirstOrDefaultAsync(i => i.Id == id);
        }

        public async Task<Invitation?> FetchUnusedByTokenAsync(string token)
        {
            return await _context.Invitations
                .FirstOrDefaultAsync(i => i.Token == token && !i.Used);
        }

        public async Task CreateAsync(Invitation invitation)
        {
            _context.Invitations.Add(invitation);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateAsync(Invitation invitation)
        {
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(Invitation invitation)
        {
            _context.Invitations.Remove(invitation);
            await _context.SaveChangesAsync();
        }

        public async Task ReplaceSignupAsync(Invitation invitation)
        {
            var now = DateTime.UtcNow;
            await _context.Invitations
                .Where(i => i.CreatedById == null && !i.Used && (i.Email == invitation.Email || i.ExpiresAt < now))
                .ExecuteDeleteAsync();
            _context.Invitations.Add(invitation);
            await _context.SaveChangesAsync();
        }

        public async Task ConsumeAsync(Invitation invitation, User newUser, bool english)
        {
            _context.Users.Add(newUser);
            _context.CharacterTypes.AddRange(CharacterType.DefaultsFor(newUser, english));
            invitation.Used = true;
            await _context.SaveChangesAsync();
        }
    }
}
