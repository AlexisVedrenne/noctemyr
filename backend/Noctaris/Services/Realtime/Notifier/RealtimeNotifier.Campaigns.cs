using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Campaign settings, members and their connections.
    public sealed partial class RealtimeNotifier
    {
        public Task BroadcastCampaignStatusChanged(string campaignId, string status, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).CampaignStatusChanged(campaignId, status, originClientId);

        public Task BroadcastCampaignSettingsChanged(string campaignId, string settingsJson, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).CampaignSettingsChanged(campaignId, settingsJson, originClientId);

        public Task BroadcastGameSystemConfigChanged(string campaignId, string config, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).GameSystemConfigChanged(campaignId, config, originClientId);

        public Task BroadcastCampaignPlayersChanged(string campaignId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).CampaignPlayersChanged(campaignId);

        public async Task RevokeCampaignAccessAsync(string campaignId, string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).CampaignAccessRevoked(campaignId);
            // Let the message leave before the sockets close; the client leaves the game on it.
            await Task.Delay(300);
            GameHub.AbortCampaignConnections(campaignId, userId);
        }

        public async Task RefreshCampaignConnectionsAsync(string campaignId, string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).CampaignRoleChanged(campaignId);
            await Task.Delay(300);
            GameHub.AbortCampaignConnections(campaignId, userId);
        }

        public async Task DisconnectUserAsync(string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).AccountDisabled();
            // Let the message leave before the sockets close; the client signs out on it.
            await Task.Delay(300);
            GameHub.AbortUserConnections(userId);
        }
    }
}
