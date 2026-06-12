using AutoMapper;
using Noctaris.DTOs.Inventory;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.InventoryRepo;
using Noctaris.Repositories.MapPinRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.InventoryService
{
    public class InventoryService : IInventoryService
    {
        private readonly IInventoryRepository _repo;
        private readonly IMapPinRepository _pinRepo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public InventoryService(IInventoryRepository repo, IMapPinRepository pinRepo, IMapper mapper, IRealtimeNotifier realtime)
        {
            _repo = repo;
            _pinRepo = pinRepo;
            _mapper = mapper;
            _realtime = realtime;
        }

        public async Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId)
        {
            var items = await _repo.GetByCharacterAsync(characterId);
            return _mapper.Map<ICollection<InventoryItemDto>>(items);
        }

        public async Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid requesterId, CreateInventoryItemDto dto, string? clientId)
        {
            // Auth check done at controller level via character ownership
            var item = new InventoryItem
            {
                CharacterId = characterId,
                Name = dto.Name,
                Description = dto.Description,
                Quantity = Math.Max(1, dto.Quantity),
                ImageMediaFileId = dto.ImageMediaFileId,
                SourcePinId = dto.SourcePinId,
                CreatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(item);
            var result = _mapper.Map<InventoryItemDto>(created);

            // Fetch with character to get campaignId for broadcast
            var withChar = await _repo.GetByIdAsync(created.Id);
            if (withChar?.Character?.Campaign != null && clientId != null)
                await _realtime.BroadcastInventoryItemAdded(withChar.Character.Campaign.Id.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        public async Task<InventoryItemDto> UpdateItemAsync(Guid characterId, Guid itemId, Guid requesterId, CreateInventoryItemDto dto, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);

            item.Name = dto.Name;
            item.Description = dto.Description;
            item.Quantity = Math.Max(1, dto.Quantity);
            item.ImageMediaFileId = dto.ImageMediaFileId;

            await _repo.UpdateAsync(item);
            var result = _mapper.Map<InventoryItemDto>(item);

            if (item.Character?.Campaign != null && clientId != null)
                await _realtime.BroadcastInventoryItemUpdated(item.Character.Campaign.Id.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        public async Task DeleteItemAsync(Guid characterId, Guid itemId, Guid requesterId, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);

            var campaignId = item.Character?.Campaign?.Id.ToString();
            await _repo.DeleteAsync(item);

            if (campaignId != null && clientId != null)
                await _realtime.BroadcastInventoryItemRemoved(campaignId, characterId.ToString(), itemId.ToString(), clientId);
        }

        public async Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, Guid targetCharacterId, Guid requesterId, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);

            var campaignId = item.Character?.Campaign?.Id.ToString();
            var fromCharacterId = characterId.ToString();

            item.CharacterId = targetCharacterId;
            await _repo.UpdateAsync(item);
            var result = _mapper.Map<InventoryItemDto>(item);

            if (campaignId != null && clientId != null)
                await _realtime.BroadcastInventoryItemGiven(campaignId, fromCharacterId, targetCharacterId.ToString(), result, clientId);

            return result;
        }

        public async Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid pinId, Guid requesterId, string? clientId)
        {
            var pin = await _pinRepo.FetchByIdAsync(pinId)
                ?? throw new AppException("Épingle introuvable.", 404);

            if (!pin.IsPickupable)
                throw new AppException("Cette épingle ne peut pas être ramassée.", 400);

            var item = new InventoryItem
            {
                CharacterId = characterId,
                Name = pin.Title ?? "Objet inconnu",
                Description = pin.Content,
                ImageMediaFileId = pin.MediaFileId,
                SourcePinId = pin.Id,
                SourcePinType = pin.Type.ToString(),
                Quantity = 1,
                CreatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(item);
            var stageId = pin.MapStageId.ToString();

            pin.IsPickedUp = true;
            pin.PickedUpByCharacterId = characterId;
            await _pinRepo.UpdateAsync(pin);
            if (clientId != null)
                await _realtime.BroadcastMapPinDeleted(stageId, pinId.ToString(), clientId);

            var withChar = await _repo.GetByIdAsync(created.Id);
            var result = _mapper.Map<InventoryItemDto>(withChar ?? created);

            if (withChar?.Character?.Campaign != null && clientId != null)
                await _realtime.BroadcastInventoryItemAdded(withChar.Character.Campaign.Id.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        private static void CheckAccess(InventoryItem item, Guid requesterId)
        {
            bool ownsCharacter = item.Character?.Owner?.Id == requesterId;
            bool isWorldOwner = item.Character?.Campaign?.World?.Owner?.Id == requesterId;
            bool isGM = item.Character?.Campaign?.CampaignUserRoles?
                .Any(r => r.UserId == requesterId && r.Name == CampaignRole.GameMaster) ?? false;

            if (!ownsCharacter && !isWorldOwner && !isGM)
                throw new AppException("Accès refusé.", 403);
        }
    }
}
