using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterNoteRepo
{
    public interface ICharacterNoteRepository
    {
        /// <summary>Notes of a character in a campaign that the reader may see (with their author).</summary>
        Task<List<CharacterNote>> FetchVisibleAsync(Guid characterId, Guid campaignId, Guid readerId, bool readerIsGm);
        Task<CharacterNote?> FetchByIdAsync(Guid id);
        Task<CharacterNote> CreateAsync(CharacterNote note);
        Task<CharacterNote> UpdateAsync(CharacterNote note);
        Task DeleteAsync(CharacterNote note);
    }
}
