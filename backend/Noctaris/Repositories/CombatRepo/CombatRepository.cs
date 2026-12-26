using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.CombatRepo
{
    public class CombatRepository : ICombatRepository
    {
        private readonly NoctarisContext _context;

        public CombatRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<CombatSession?> FetchActiveByCampaignIdAsync(Guid campaignId)
        {
            return await _context.CombatSessions
                .Include(s => s.Participants)
                    .ThenInclude(p => p.Character)
                        .ThenInclude(c => c!.Owner)
                .Where(s => s.CampaignId == campaignId && s.Status == CombatStatus.Active)
                .SingleOrDefaultAsync();
        }

        public async Task<CombatSession?> FetchByIdAsync(Guid id)
        {
            return await _context.CombatSessions
                .Include(s => s.Participants)
                    .ThenInclude(p => p.Character)
                        .ThenInclude(c => c!.Owner)
                .SingleOrDefaultAsync(s => s.Id == id);
        }

        public async Task<CombatSession> CreateAsync(CombatSession session)
        {
            _context.CombatSessions.Add(session);
            await _context.SaveChangesAsync();
            return await _context.CombatSessions
                .Include(s => s.Participants)
                    .ThenInclude(p => p.Character)
                        .ThenInclude(c => c!.Owner)
                .SingleAsync(s => s.Id == session.Id);
        }

        public async Task<CombatSession> UpdateAsync(CombatSession session)
        {
            session.UpdatedAt = DateTime.UtcNow;
            _context.CombatSessions.Update(session);
            await _context.SaveChangesAsync();
            return await _context.CombatSessions
                .Include(s => s.Participants)
                    .ThenInclude(p => p.Character)
                        .ThenInclude(c => c!.Owner)
                .SingleAsync(s => s.Id == session.Id);
        }

        public async Task DeleteAsync(Guid id)
        {
            var session = await _context.CombatSessions.FindAsync(id);
            if (session != null)
            {
                _context.CombatSessions.Remove(session);
                await _context.SaveChangesAsync();
            }
        }

        public async Task JoinAsync(CombatSession session, CombatParticipant participant)
        {
            _context.CombatParticipants.Add(participant);
            session.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task<CombatParticipant?> FetchParticipantByIdAsync(Guid id)
        {
            return await _context.CombatParticipants
                .Include(p => p.CombatSession)
                .SingleOrDefaultAsync(p => p.Id == id);
        }

        public async Task<CombatParticipant> AddParticipantAsync(CombatParticipant participant)
        {
            _context.CombatParticipants.Add(participant);
            await _context.SaveChangesAsync();
            return await _context.CombatParticipants
                .Include(p => p.Character)
                    .ThenInclude(c => c!.Owner)
                .SingleAsync(p => p.Id == participant.Id);
        }

        public async Task<CombatParticipant> UpdateParticipantAsync(CombatParticipant participant)
        {
            participant.UpdatedAt = DateTime.UtcNow;
            _context.CombatParticipants.Update(participant);
            await _context.SaveChangesAsync();
            return await _context.CombatParticipants
                .Include(p => p.Character)
                    .ThenInclude(c => c!.Owner)
                .SingleAsync(p => p.Id == participant.Id);
        }

        public async Task RemoveParticipantAsync(CombatSession session, CombatParticipant participant)
        {
            _context.CombatParticipants.Remove(participant);
            session.Participants.Remove(participant);
            session.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }
    }
}
