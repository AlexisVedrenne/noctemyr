using Noctaris.DTOs.Combat;

namespace Noctaris.Services.Combat
{
    public interface ICombatService
    {
        Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId);
        Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, CreateCombatSessionDto dto, string clientId);
        Task EndSessionAsync(Guid sessionId, Guid requestingUserId, string clientId);
        Task<CombatParticipantDto> AddParticipantAsync(Guid sessionId, Guid requestingUserId, AddCombatParticipantDto dto, string clientId);
        Task<CombatParticipantDto> UpdateParticipantAsync(Guid sessionId, Guid participantId, Guid requestingUserId, UpdateCombatParticipantDto dto, string clientId);
        Task RemoveParticipantAsync(Guid sessionId, Guid participantId, Guid requestingUserId, string clientId);
        Task<CombatSessionDto> AdvanceTurnAsync(Guid sessionId, Guid requestingUserId, string clientId);
        Task<CombatSessionDto> JoinWithTokenAsync(Guid sessionId, Guid requestingUserId, JoinCombatDto dto, string clientId);
    }
}
