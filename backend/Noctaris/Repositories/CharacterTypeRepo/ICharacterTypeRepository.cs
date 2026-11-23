using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterTypeRepo
{
    public interface ICharacterTypeRepository
    {
        Task<CharacterType?> FetchCharacterTypeByIdAsync(Guid id);
        /// <summary>Case-insensitive lookup.</summary>
        Task<CharacterType?> FetchCharacterTypeByNameAsync(string name);
        Task<Guid> CreateCharacterTypeAsync(CharacterType characterType);
        Task<ICollection<CharacterType>> FetchAllAsync();
        /// <summary>Characters per type (types never used are absent).</summary>
        Task<Dictionary<Guid, int>> GetCharacterCountsAsync();
        Task<int> CountCharactersAsync(Guid typeId);
        /// <summary>Saves a tracked entity (fetched from this context).</summary>
        Task UpdateCharacterTypeAsync(CharacterType characterType);
        Task DeleteCharacterTypeAsync(CharacterType characterType);
    }
}
