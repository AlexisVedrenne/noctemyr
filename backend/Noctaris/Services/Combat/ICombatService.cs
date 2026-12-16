using Noctaris.DTOs.Combat;

namespace Noctaris.Services.Combat
{
    public interface ICombatService
    {
        /// <summary>Running fight as <paramref name="viewerId"/> may see it (hidden HP removed for a player).</summary>
        Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId, Guid viewerId);
        Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, string userPseudo, CreateCombatSessionDto dto, string clientId);
        Task EndSessionAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId);
        Task<CombatParticipantDto> AddParticipantAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, AddCombatParticipantDto dto, string clientId);
        Task<CombatParticipantDto> UpdateParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, UpdateCombatParticipantDto dto, string clientId);
        Task RemoveParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, string clientId);
        /// <summary>Sets the turn order (initiative untouched); the participant whose turn it is keeps it. GM only.</summary>
        Task<CombatSessionDto> ReorderParticipantsAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, ReorderCombatParticipantsDto dto, string clientId);
        /// <summary>
        /// Damage / heal on participants (HP clamped to 0..max, written to the sheet when the participant has one)
        /// and a chat log line. GM: any participant; player: participants of their own characters.
        /// </summary>
        Task<CombatSessionDto> ApplyHpAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, ApplyCombatHpDto dto, string clientId);
        Task<CombatSessionDto> AdvanceTurnAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId);
        Task<JoinCombatResultDto> JoinWithTokenAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, JoinCombatDto dto, string clientId);
    }
}
