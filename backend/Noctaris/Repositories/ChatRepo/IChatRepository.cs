using Noctaris.Entities;

namespace Noctaris.Repositories.ChatRepo
{
    public interface IChatRepository
    {
        Task<ICollection<ChatMessage>> FetchByCampaignAsync(Guid campaignId, int limit = 100);
        Task<ChatMessage> CreateAsync(ChatMessage message);
        Task<ChatMessage?> FetchByIdAsync(Guid id);
        Task DeleteAsync(ChatMessage message);
    }
}
