using Noctaris.Entities;

namespace Noctaris.Repositories.CombatRepo
{
    public interface ICombatRepository
    {
        Task<CombatSession?> FetchActiveByByCampaignIdAsync(Guid campaignId);
        Task<CombatSession?> FetchByIdAsync(Guid id);
        Task<CombatSession> CreateAsync(CombatSession session);
        Task<CombatSession> UpdateAsync(CombatSession session);
        Task DeleteAsync(Guid id);
        Task<CombatParticipant?> FetchParticipantByIdAsync(Guid id);
        Task<CombatParticipant> AddParticipantAsync(CombatParticipant participant);
        Task<CombatParticipant> UpdateParticipantAsync(CombatParticipant participant);
        Task DeleteParticipantAsync(Guid id);
    }
}
