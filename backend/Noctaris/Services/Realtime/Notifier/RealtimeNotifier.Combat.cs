using Noctaris.DTOs.Combat;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Combat.
    public sealed partial class RealtimeNotifier
    {
        // Hidden HP: GMs get the full data, the players' group the view without them (never the campaign group).
        private Task ToCampaignSplit<T>(Guid campaignId, T full, T? playersView, Func<IGameClient, T, Task> send) where T : class
        {
            var id = campaignId.ToString();
            if (playersView is null) return send(_hub.Clients.Group(HubGroups.Campaign(id)), full);
            return Task.WhenAll(
                send(_hub.Clients.Group(HubGroups.CampaignGm(id)), full),
                send(_hub.Clients.Group(HubGroups.CampaignPlayers(id)), playersView));
        }

        public Task BroadcastCombatStarted(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatStarted(campaignId, s, originClientId));

        public Task BroadcastCombatEnded(Guid campaignId, Guid sessionId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatEnded(campaignId, sessionId, originClientId);

        public Task BroadcastCombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId, participant, playersView, (c, p) => c.CombatParticipantAdded(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId, participant, playersView, (c, p) => c.CombatParticipantUpdated(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatParticipantRemoved(campaignId, participantId, originClientId);

        public Task BroadcastCombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatSessionUpdated(campaignId, s, originClientId));

        public Task BroadcastCombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatTurnAdvanced(campaignId, s, originClientId));
    }
}
