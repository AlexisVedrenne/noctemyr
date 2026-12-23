using Noctaris.DTOs.World;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Chat messages and secret rolls.
    public sealed partial class RealtimeNotifier
    {
        public Task BroadcastMessageCreated(string campaignId, ChatMessageDto message, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MessageCreated(campaignId, message, originClientId);

        public Task BroadcastMessageDeleted(string campaignId, string messageId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MessageDeleted(campaignId, messageId, originClientId);

        public async Task BroadcastPrivateMessage(string senderId, string targetUserId, string campaignId, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group($"user:{senderId}").MessageCreated(campaignId, message, originClientId);
            await _hub.Clients.Group($"user:{targetUserId}").MessageCreated(campaignId, message, originClientId);
        }

        // Secret roll result: its author and the GMs (a GM author gets it twice; clients drop the copy by id).
        public async Task BroadcastSecretRoll(string userId, string campaignId, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).MessageCreated(campaignId, message, originClientId);
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).MessageCreated(campaignId, message, originClientId);
        }

        // "Secret roll, result hidden": the players (the GMs see the result itself).
        public Task BroadcastSecretRollNotice(string campaignId, ChatMessageDto message, string originClientId)
            => _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId)).MessageCreated(campaignId, message, originClientId);

        public async Task BroadcastGameMasterMessage(string campaignId, string authorId, bool authorIsGm, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).MessageCreated(campaignId, message, originClientId);
            if (!authorIsGm)
                await _hub.Clients.Group(HubGroups.User(authorId)).MessageCreated(campaignId, message, originClientId);
        }
    }
}
