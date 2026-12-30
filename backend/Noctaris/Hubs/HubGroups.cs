namespace Noctaris.Hubs
{
    /// <summary>
    /// SignalR group names. Every stage/campaign has a shared group plus a
    /// role sub-group so GM-only payloads (private journal, hidden pins) never
    /// reach player sockets.
    /// </summary>
    public static class HubGroups
    {
        public static string Stage(string stageId) => $"stage:{stageId}";
        public static string StageGm(string stageId) => $"stage:{stageId}:gm";
        public static string StagePlayers(string stageId) => $"stage:{stageId}:players";
        /// <summary>One player's screens on a level: tokens go there, each player gets the ones they see (StageSight).</summary>
        public static string StagePlayer(Guid stageId, Guid userId) => $"stage:{stageId}:player:{userId}";
        public static string Campaign(string campaignId) => $"campaign:{campaignId}";
        public static string CampaignGm(string campaignId) => $"campaign:{campaignId}:gm";
        public static string CampaignPlayers(string campaignId) => $"campaign:{campaignId}:players";
        public static string User(string userId) => $"user:{userId}";
    }
}
