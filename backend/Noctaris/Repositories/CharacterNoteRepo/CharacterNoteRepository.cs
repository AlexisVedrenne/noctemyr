using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterNoteRepo
{
    public class CharacterNoteRepository : ICharacterNoteRepository
    {
        private readonly NoctarisContext _context;

        public CharacterNoteRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<List<CharacterNote>> FetchVisibleAsync(Guid characterId, Guid campaignId, Guid readerId, bool readerIsGm)
        {
            return await _context.CharacterNotes
                .Include(n => n.Author)
                .Where(n => n.CharacterId == characterId && n.CampaignId == campaignId
                    && (readerIsGm || n.IsShared || n.AuthorId == readerId))
                .OrderByDescending(n => n.IsPinned)
                .ThenByDescending(n => n.UpdatedAt)
                .ToListAsync();
        }

        public async Task<CharacterNote?> FetchByIdAsync(Guid id)
        {
            return await _context.CharacterNotes.Include(n => n.Author).FirstOrDefaultAsync(n => n.Id == id);
        }

        public async Task<CharacterNote> CreateAsync(CharacterNote note)
        {
            _context.CharacterNotes.Add(note);
            await _context.SaveChangesAsync();
            await _context.Entry(note).Reference(n => n.Author).LoadAsync();
            return note;
        }

        public async Task<CharacterNote> UpdateAsync(CharacterNote note)
        {
            _context.CharacterNotes.Update(note);
            await _context.SaveChangesAsync();
            return note;
        }

        public async Task DeleteAsync(CharacterNote note)
        {
            _context.CharacterNotes.Remove(note);
            await _context.SaveChangesAsync();
        }
    }
}
