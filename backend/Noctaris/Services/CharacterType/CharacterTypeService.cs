using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterTypeRepo;

namespace Noctaris.Services.CharacterTypeService
{
    public class CharacterTypeService : ICharacterTypeService
    {
        private const int MaxNameLength = 50;
        private readonly IMapper _mapper;
        private readonly ICharacterTypeRepository _characterTypeRepository;

        public CharacterTypeService(ICharacterTypeRepository characterTypeRepository, IMapper mapper)
        {
            _mapper = mapper;
            _characterTypeRepository = characterTypeRepository;
        }

        public async Task<CharacterTypeDto> FetchCharacterTypeById(Guid id)
        {
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(id)
                ?? throw new AppException("Type introuvable.", 404);
            var dto = _mapper.Map<CharacterTypeDto>(characterType);
            dto.CharacterCount = await _characterTypeRepository.CountCharactersAsync(id);
            return dto;
        }

        /// <summary>Trimmed, non-empty, at most 50 characters, unique (case-insensitive) except for <paramref name="selfId"/>.</summary>
        private async Task<string> ValidNameAsync(string? raw, Guid? selfId)
        {
            var name = raw?.Trim() ?? string.Empty;
            if (name.Length == 0 || name.Length > MaxNameLength)
                throw new AppException("Le nom du type est obligatoire (50 caractères au plus).", 400);
            var existing = await _characterTypeRepository.FetchCharacterTypeByNameAsync(name);
            if (existing != null && existing.Id != selfId)
                throw new AppException("Un type porte déjà ce nom.", 409);
            return name;
        }

        public async Task<Guid> CreateCharacterType(CharacterTypeDto characterTypeDto)
        {
            var name = await ValidNameAsync(characterTypeDto.Name, null);
            return await _characterTypeRepository.CreateCharacterTypeAsync(new CharacterType { Name = name });
        }

        public async Task<ICollection<CharacterTypeDto>> FetchAll()
        {
            var characterTypes = await _characterTypeRepository.FetchAllAsync();
            var counts = await _characterTypeRepository.GetCharacterCountsAsync();
            var dtos = _mapper.Map<ICollection<CharacterTypeDto>>(characterTypes);
            foreach (var dto in dtos)
                dto.CharacterCount = counts.GetValueOrDefault(dto.Id);
            return dtos;
        }

        public async Task UpdateCharacterType(CharacterTypeDto characterTypeDto)
        {
            if (characterTypeDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni.", 400);
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(characterTypeDto.Id)
                ?? throw new AppException("Type introuvable.", 404);

            // Only the name is editable: dates and links stay as they are.
            characterType.Name = await ValidNameAsync(characterTypeDto.Name, characterType.Id);
            await _characterTypeRepository.UpdateCharacterTypeAsync(characterType);
        }

        public async Task DeleteCharacterType(Guid id)
        {
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(id)
                ?? throw new AppException("Type introuvable.", 404);

            // The database cascades a type to its characters: never let that happen by surprise.
            var used = await _characterTypeRepository.CountCharactersAsync(id);
            if (used > 0)
                throw new AppException($"Ce type est utilisé par {used} personnage(s) : changez-leur de type avant de le supprimer.", 409);

            await _characterTypeRepository.DeleteCharacterTypeAsync(characterType);
        }
    }
}
