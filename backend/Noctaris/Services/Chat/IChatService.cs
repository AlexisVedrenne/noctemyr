using Noctaris.DTOs.World;

namespace Noctaris.Services.ChatService
{
    public interface IChatService
    {
        Task<ICollection<ChatMessageDto>> FetchByCampaignAsync(Guid campaignId, Guid userId);
        Task<ChatMessageDto> CreateMessageAsync(CreateChatMessageDto dto, string? originClientId, Guid userId, string userPseudo);
        Task DeleteMessageAsync(Guid id, Guid userId, string? originClientId);
    }
}
