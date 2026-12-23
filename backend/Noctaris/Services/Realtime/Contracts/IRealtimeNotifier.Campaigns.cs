namespace Noctaris.Services.Realtime
{
    // Campaign settings, members and their connections.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastCampaignStatusChanged(string campaignId, string status, string originClientId);
        Task BroadcastCampaignSettingsChanged(string campaignId, string settingsJson, string originClientId);
        Task BroadcastGameSystemConfigChanged(string campaignId, string config, string originClientId);
        Task BroadcastCampaignPlayersChanged(string campaignId);

        /// <summary>Tells the removed user, then closes their connections to the campaign.</summary>
        Task RevokeCampaignAccessAsync(string campaignId, string userId);

        /// <summary>Tells the user, then closes their connections to the campaign so they rejoin with their new role.</summary>
        Task RefreshCampaignConnectionsAsync(string campaignId, string userId);

        /// <summary>Tells the user's open tabs to sign out, then closes their realtime connections.</summary>
        Task DisconnectUserAsync(string userId);
    }
}
