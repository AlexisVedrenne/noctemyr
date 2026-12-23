using Noctaris.DTOs.World;

namespace Noctaris.Services.Realtime
{
    // Chat messages and secret rolls.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastMessageCreated(string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastMessageDeleted(string campaignId, string messageId, string originClientId);
        Task BroadcastPrivateMessage(string senderId, string targetUserId, string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastSecretRoll(string userId, string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastSecretRollNotice(string campaignId, ChatMessageDto message, string originClientId);

        /// <summary>Chat message for the campaign GMs, plus its author when the author is not a GM.</summary>
        Task BroadcastGameMasterMessage(string campaignId, string authorId, bool authorIsGm, ChatMessageDto message, string originClientId);
    }
}
