using Noctaris.DTOs.World;

namespace Noctaris.Services.ChatService
{
    public interface IChatService
    {
        Task<ICollection<ChatMessageDto>> FetchByCampaignAsync(Guid campaignId, Guid userId);
        Task<ChatMessageDto> CreateMessageAsync(CreateChatMessageDto dto, string? originClientId, Guid userId, string userPseudo);
        Task DeleteMessageAsync(Guid id, Guid userId, string? originClientId);
        /// <summary>Combat HP log line. gmOnly: GMs and the author only (type 5), else everyone (type 4).</summary>
        Task PostCombatLogAsync(Guid campaignId, Guid userId, string userPseudo, string content, bool gmOnly, string? originClientId);
    }
}
