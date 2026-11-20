using Noctaris.Entities;

namespace Noctaris.Repositories.CombatRepo
{
    public interface ICombatRepository
    {
        Task<CombatSession?> FetchActiveByCampaignIdAsync(Guid campaignId);
        Task<CombatSession?> FetchByIdAsync(Guid id);
        Task<CombatSession> CreateAsync(CombatSession session);
        Task<CombatSession> UpdateAsync(CombatSession session);
        Task DeleteAsync(Guid id);
        Task<CombatParticipant?> FetchParticipantByIdAsync(Guid id);
        Task<CombatParticipant> AddParticipantAsync(CombatParticipant participant);
        Task<CombatParticipant> UpdateParticipantAsync(CombatParticipant participant);
        /// <summary>
        /// Removes <paramref name="participant"/> from the tracked <paramref name="session"/> and saves it with the
        /// session's pending changes (renumbered orders, turn index) in one SaveChanges.
        /// </summary>
        Task RemoveParticipantAsync(CombatSession session, CombatParticipant participant);

        /// <summary>
        /// Adds <paramref name="participant"/> to the tracked <paramref name="session"/> and saves it with the
        /// session's pending changes (shifted orders, turn index) in one SaveChanges.
        /// </summary>
        Task JoinAsync(CombatSession session, CombatParticipant participant);
    }
}
