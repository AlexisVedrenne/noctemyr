using Noctaris.DTOs.Combat;

namespace Noctaris.Services.Combat
{
    public interface ICombatService
    {
        Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId);
        Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, CreateCombatSessionDto dto, string clientId);
        Task EndSessionAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId);
        Task<CombatParticipantDto> AddParticipantAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, AddCombatParticipantDto dto, string clientId);
        Task<CombatParticipantDto> UpdateParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, UpdateCombatParticipantDto dto, string clientId);
        Task RemoveParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, string clientId);
        /// <summary>Sets the turn order (initiative untouched); the participant whose turn it is keeps it. GM only.</summary>
        Task<CombatSessionDto> ReorderParticipantsAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, ReorderCombatParticipantsDto dto, string clientId);
        Task<CombatSessionDto> AdvanceTurnAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId);
        Task<CombatSessionDto> JoinWithTokenAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, JoinCombatDto dto, string clientId);
    }
}
