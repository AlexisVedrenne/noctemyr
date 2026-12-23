using Noctaris.DTOs.Combat;

namespace Noctaris.Services.Realtime
{
    // Combat.
    public partial interface IRealtimeNotifier
    {
        // playersView: the same data with the HP players may not see removed. Null = everyone gets `session`
        // (campaign group); otherwise the GMs get `session` and the players' group gets `playersView`.
        Task BroadcastCombatStarted(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
        Task BroadcastCombatEnded(Guid campaignId, Guid sessionId, string originClientId);
        Task BroadcastCombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null);
        Task BroadcastCombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null);
        Task BroadcastCombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId);
        Task BroadcastCombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
        Task BroadcastCombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
    }
}
