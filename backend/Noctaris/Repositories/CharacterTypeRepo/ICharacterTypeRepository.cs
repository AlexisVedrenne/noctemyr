using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterTypeRepo
{
    public interface ICharacterTypeRepository
    {
        Task<CharacterType?> FetchCharacterTypeByIdAsync(Guid id);
        Task<CharacterType?> FetchCharacterTypeByNameAsync(string name);
        Task<Guid> CreateCharacterTypeAsync(CharacterType characterType);
        Task<ICollection<CharacterType>> FetchAllAsync();
        Task UpdateCharacterTypeAsync(CharacterType characterType);
        Task DeleteCharacterTypeAsync(Guid id);
    }
}
