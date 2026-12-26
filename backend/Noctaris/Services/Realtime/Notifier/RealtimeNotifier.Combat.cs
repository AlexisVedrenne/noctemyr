using Noctaris.DTOs.Combat;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Combat.
    public sealed partial class RealtimeNotifier
    {
        public Task BroadcastCombatStarted(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId.ToString(), session, playersView, (c, s) => c.CombatStarted(campaignId, s, originClientId));

        public Task BroadcastCombatEnded(Guid campaignId, Guid sessionId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatEnded(campaignId, sessionId, originClientId);

        public Task BroadcastCombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId.ToString(), participant, playersView, (c, p) => c.CombatParticipantAdded(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId.ToString(), participant, playersView, (c, p) => c.CombatParticipantUpdated(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatParticipantRemoved(campaignId, participantId, originClientId);

        public Task BroadcastCombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId.ToString(), session, playersView, (c, s) => c.CombatSessionUpdated(campaignId, s, originClientId));

        public Task BroadcastCombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId.ToString(), session, playersView, (c, s) => c.CombatTurnAdvanced(campaignId, s, originClientId));
    }
}
