using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.ChatRepo
{
    public class ChatRepository : IChatRepository
    {
        private readonly NoctarisContext _context;

        public ChatRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<ChatMessage>> FetchByCampaignAsync(Guid campaignId, int limit = 100)
        {
            return await _context.ChatMessages
                .Where(m => m.CampaignId == campaignId && m.IsShow)
                .Include(m => m.Author)
                .OrderByDescending(m => m.CreatedAt)
                .Take(limit)
                .OrderBy(m => m.CreatedAt)
                .ToListAsync();
        }

        public async Task<ChatMessage> CreateAsync(ChatMessage message)
        {
            _context.ChatMessages.Add(message);
            await _context.SaveChangesAsync();
            return await _context.ChatMessages
                .Include(m => m.Author)
                .Include(m => m.Campaign)
                .SingleAsync(m => m.Id == message.Id);
        }

        public async Task<ChatMessage?> FetchByIdAsync(Guid id)
        {
            return await _context.ChatMessages
                .Include(m => m.Author)
                .Include(m => m.Campaign)
                .SingleOrDefaultAsync(m => m.Id == id);
        }

        public async Task DeleteAsync(ChatMessage message)
        {
            message.IsShow = false;
            _context.ChatMessages.Update(message);
            await _context.SaveChangesAsync();
        }
    }
}
