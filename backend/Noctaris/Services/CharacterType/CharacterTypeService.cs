using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterTypeRepo;

namespace Noctaris.Services.CharacterTypeService
{
    /// <summary>
    /// Character types belong to an account: each account manages its own and uses them in its
    /// campaigns (a campaign uses the types of its world's owner). documents/feature-types-personnage.md
    /// </summary>
    public class CharacterTypeService : ICharacterTypeService
    {
        private const int MaxNameLength = 50;
        private readonly IMapper _mapper;
        private readonly ICharacterTypeRepository _characterTypeRepository;
        private readonly ICampaignRepository _campaignRepository;

        public CharacterTypeService(ICharacterTypeRepository characterTypeRepository, ICampaignRepository campaignRepository, IMapper mapper)
        {
            _mapper = mapper;
            _characterTypeRepository = characterTypeRepository;
            _campaignRepository = campaignRepository;
        }

        private async Task<ICollection<CharacterTypeDto>> WithCountsAsync(ICollection<CharacterType> types)
        {
            var counts = await _characterTypeRepository.GetCharacterCountsAsync(types.Select(t => t.Id));
            var dtos = _mapper.Map<ICollection<CharacterTypeDto>>(types);
            foreach (var dto in dtos)
                dto.CharacterCount = counts.GetValueOrDefault(dto.Id);
            return dtos;
        }

        /// <summary>One of the user's own types, else 404 (another account's type is not theirs to see or change).</summary>
        private async Task<CharacterType> FetchOwnAsync(Guid id, Guid userId)
        {
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(id);
            if (characterType == null || characterType.OwnerId != userId)
                throw new AppException("Type introuvable.", 404);
            return characterType;
        }

        public async Task<CharacterTypeDto> FetchCharacterTypeById(Guid id, Guid userId)
        {
            var characterType = await FetchOwnAsync(id, userId);
            var dto = _mapper.Map<CharacterTypeDto>(characterType);
            dto.CharacterCount = await _characterTypeRepository.CountCharactersAsync(id);
            return dto;
        }

        /// <summary>Trimmed, non-empty, at most 50 characters, unique among the owner's types (case-insensitive) except for <paramref name="selfId"/>.</summary>
        private async Task<string> ValidNameAsync(string? raw, Guid ownerId, Guid? selfId)
        {
            var name = raw?.Trim() ?? string.Empty;
            if (name.Length == 0 || name.Length > MaxNameLength)
                throw new AppException("Le nom du type est obligatoire (50 caractères au plus).", 400);
            var existing = await _characterTypeRepository.FetchByOwnerAndNameAsync(ownerId, name);
            if (existing != null && existing.Id != selfId)
                throw new AppException("Vous avez déjà un type de ce nom.", 409);
            return name;
        }

        public async Task<CharacterTypeDto> CreateCharacterType(CharacterTypeDto characterTypeDto, Guid userId)
        {
            var name = await ValidNameAsync(characterTypeDto.Name, userId, null);
            var characterType = new CharacterType { Name = name, OwnerId = userId };
            await _characterTypeRepository.CreateCharacterTypeAsync(characterType);
            return _mapper.Map<CharacterTypeDto>(characterType);
        }

        public async Task<ICollection<CharacterTypeDto>> FetchMine(Guid userId)
            => await WithCountsAsync(await _characterTypeRepository.FetchByOwnerAsync(userId));

        public async Task<ICollection<CharacterTypeDto>> FetchForCampaign(Guid campaignId)
        {
            var owner = await _campaignRepository.GetWorldOwnerAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            return await WithCountsAsync(await _characterTypeRepository.FetchByOwnerAsync(owner.Id));
        }

        public async Task UpdateCharacterType(CharacterTypeDto characterTypeDto, Guid userId)
        {
            if (characterTypeDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni.", 400);
            var characterType = await FetchOwnAsync(characterTypeDto.Id, userId);

            // Only the name is editable: dates and links stay as they are.
            characterType.Name = await ValidNameAsync(characterTypeDto.Name, userId, characterType.Id);
            await _characterTypeRepository.UpdateCharacterTypeAsync(characterType);
        }

        public async Task DeleteCharacterType(Guid id, Guid? replacementId, Guid userId)
        {
            var characterType = await FetchOwnAsync(id, userId);

            // The database cascades a type to its characters: they move to a replacement first.
            var used = await _characterTypeRepository.CountCharactersAsync(id);
            if (used > 0)
            {
                if (replacementId is not Guid newTypeId)
                    throw new AppException("Ce type est utilisé : choisissez le type qui le remplace.", 400);
                if (newTypeId == id)
                    throw new AppException("Le type de remplacement doit être un autre type.", 400);
                await FetchOwnAsync(newTypeId, userId);
            }

            await _characterTypeRepository.ReplaceAndDeleteAsync(characterType, used > 0 ? replacementId : null);
        }
    }
}
