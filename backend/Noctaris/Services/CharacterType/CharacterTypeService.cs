using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterTypeRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CampaignRepo;

namespace Noctaris.Services.CharacterTypeService
{
    public class CharacterTypeService : ICharacterTypeService
    {
        private readonly IMapper _mapper;
        private readonly ICharacterTypeRepository _characterTypeRepository;

        public CharacterTypeService(ICharacterTypeRepository characterTypeRepository, IMapper mapper)
        {
            _mapper = mapper;
            _characterTypeRepository = characterTypeRepository;
        }

        public async Task<CharacterTypeDto> FetchCharacterTypeById(Guid id)
        {
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(id);
            CharacterTypeDto characterTypeDto = _mapper.Map<CharacterTypeDto>(characterType);
            if (characterTypeDto != null)
            {
                return characterTypeDto;
            }
            else
            {
                throw new AppException("Type introuvable.", 404);
            }
        }

        public async Task<Guid> CreateCharacterType(CharacterTypeDto characterTypeDto)
        {
            var type = await _characterTypeRepository.FetchCharacterTypeByNameAsync(characterTypeDto.Name);
            if (type != null)
            {
                throw new AppException("Ce type existe déjà.");
            }
            var characterType = new CharacterType
            {
                Name = characterTypeDto.Name
            };
            Guid id = await _characterTypeRepository.CreateCharacterTypeAsync(characterType);
            return id;
        }

        public async Task<ICollection<CharacterTypeDto>> FetchAll()
        {
            var characterTypes = await _characterTypeRepository.FetchAllAsync();
            return _mapper.Map<ICollection<CharacterTypeDto>>(characterTypes);
        }
        public async Task UpdateCharacterType(CharacterTypeDto characterTypeDto)
        {
            if (characterTypeDto.Id == Guid.Empty)
            {
                throw new AppException("L'id doit être fourni");
            }
            var characterType = _mapper.Map<CharacterType>(characterTypeDto);
            characterType.Name = characterTypeDto.Name;
            await _characterTypeRepository.UpdateCharacterTypeAsync(characterType);
        }
        public async Task DeleteCharacterType(Guid id)
        {
            if (id == Guid.Empty)
            {
                throw new AppException("L'id doit être fourni");
            }
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(id);
            if (characterType == null)
            {
                throw new AppException("Type introuvable.", 404);
            }
            await _characterTypeRepository.DeleteCharacterTypeAsync(id);
        }
    }
}
