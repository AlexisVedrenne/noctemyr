using Noctaris.DTOs.World;
using Noctaris.Entities;

namespace Noctaris.Services.CharacterTypeService
{
    public interface ICharacterTypeService
    {
        Task<CharacterTypeDto> FetchCharacterTypeById(Guid id);
        Task<Guid> CreateCharacterType(CharacterTypeDto worldDto);
        Task<ICollection<CharacterTypeDto>> FetchAll();
        Task UpdateCharacterType(CharacterTypeDto worldDto);
        Task DeleteCharacterType(Guid id);
    }
}
