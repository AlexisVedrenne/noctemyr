using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.MjNoteRepo
{
    public class MjNoteRepository : IMjNoteRepository
    {
        private readonly NoctarisContext _context;

        public MjNoteRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<MjNote?> FetchAsync(Guid mapStageId, Guid userId)
        {
            return await _context.MjNotes
                .SingleOrDefaultAsync(n => n.MapStageId == mapStageId && n.UserId == userId);
        }

        public async Task<MjNote> UpsertAsync(Guid mapStageId, Guid userId, string content)
        {
            var note = await FetchAsync(mapStageId, userId);
            if (note == null)
            {
                note = new MjNote
                {
                    Id = Guid.NewGuid(),
                    MapStageId = mapStageId,
                    UserId = userId,
                    Content = content,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };
                _context.MjNotes.Add(note);
            }
            else
            {
                note.Content = content;
                note.UpdatedAt = DateTime.UtcNow;
                _context.MjNotes.Update(note);
            }
            await _context.SaveChangesAsync();
            return note;
        }
    }
}
