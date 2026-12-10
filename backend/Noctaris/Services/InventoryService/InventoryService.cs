using AutoMapper;
using Noctaris.DTOs.Inventory;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.InventoryRepo;
using Noctaris.Repositories.MapPinRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.InventoryService
{
    /// <summary>
    /// Inventories. A character's items have TokenId null. When the character's tokens do not share
    /// the inventory (Character.TokensShareInventory = false), each token has its own items
    /// (TokenId set), copied from the character's items (the template) when the token is placed.
    /// Every call that names a token resolves to the inventory that token actually uses.
    /// </summary>
    public class InventoryService : IInventoryService
    {
        private readonly IInventoryRepository _repo;
        private readonly IMapPinRepository _pinRepo;
        private readonly ITokenRepository _tokenRepo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public InventoryService(IInventoryRepository repo, IMapPinRepository pinRepo, ITokenRepository tokenRepo, IMapper mapper, IRealtimeNotifier realtime)
        {
            _repo = repo;
            _pinRepo = pinRepo;
            _tokenRepo = tokenRepo;
            _mapper = mapper;
            _realtime = realtime;
        }

        /// <summary>Inventory used by this token of the character: its own, or the character's (null).</summary>
        private async Task<Guid?> ResolveScopeAsync(Guid characterId, Guid? tokenId)
        {
            if (tokenId == null) return null;
            var token = await _tokenRepo.FetchTokenByIdAsync(tokenId.Value)
                ?? throw new AppException("Token introuvable.", 404);
            if (token.Character?.Id != characterId)
                throw new AppException("Ce jeton n'appartient pas à ce personnage.", 400);
            return token.Character.TokensShareInventory ? null : token.Id;
        }

        private static bool SameItem(InventoryItem a, InventoryItem b) =>
            a.Name == b.Name && a.Description == b.Description && a.ImageMediaFileId == b.ImageMediaFileId;

        private static InventoryItem CopyOf(InventoryItem item, Guid characterId, Guid? tokenId, int quantity) => new()
        {
            CharacterId = characterId,
            TokenId = tokenId,
            Name = item.Name,
            Description = item.Description,
            Quantity = quantity,
            ImageMediaFileId = item.ImageMediaFileId,
            SourcePinId = item.SourcePinId,
            SourcePinType = item.SourcePinType,
            CreatedAt = DateTime.UtcNow,
        };

        public async Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId, Guid? tokenId)
        {
            var scope = await ResolveScopeAsync(characterId, tokenId);
            var items = await _repo.GetByScopeAsync(characterId, scope);
            return _mapper.Map<ICollection<InventoryItemDto>>(items);
        }

        public async Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid? tokenId, Guid requesterId, CreateInventoryItemDto dto, string? clientId)
        {
            // Auth check done at controller level via character ownership
            var item = new InventoryItem
            {
                CharacterId = characterId,
                TokenId = await ResolveScopeAsync(characterId, tokenId),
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

        /// <summary>
        /// Gives all or part of a stack to another inventory (a token's own one when the target does not
        /// share). Joins an identical item there (quantities added). Broadcasts the source change
        /// (removed / updated) then the target change (added / updated).
        /// </summary>
        public async Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, GiveInventoryItemDto dto, Guid requesterId, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);

            var quantity = dto.Quantity ?? item.Quantity;
            if (quantity < 1 || quantity > item.Quantity)
                throw new AppException("La quantité à donner doit être comprise entre 1 et la quantité possédée.", 400);

            var targetScope = await ResolveScopeAsync(dto.TargetCharacterId, dto.TargetTokenId);
            if (dto.TargetCharacterId == item.CharacterId && targetScope == item.TokenId)
                throw new AppException("L'objet est déjà dans cet inventaire.", 400);

            var campaignId = item.Character?.Campaign?.Id.ToString();
            var whole = quantity == item.Quantity;
            var existing = (await _repo.GetByScopeAsync(dto.TargetCharacterId, targetScope)).FirstOrDefault(i => SameItem(i, item));

            InventoryItem target;
            bool targetIsNew;
            if (existing != null)
            {
                existing.Quantity += quantity;
                await _repo.UpdateAsync(existing);
                target = existing;
                targetIsNew = false;
            }
            else if (whole)
            {
                item.CharacterId = dto.TargetCharacterId;
                item.TokenId = targetScope;
                await _repo.UpdateAsync(item);
                target = item;
                targetIsNew = true;
            }
            else
            {
                target = await _repo.CreateAsync(CopyOf(item, dto.TargetCharacterId, targetScope, quantity));
                targetIsNew = true;
            }

            // Source side: gone (moved or merged whole), or fewer left.
            bool sourceRemoved = whole;
            if (whole && existing != null) await _repo.DeleteAsync(item);
            if (!whole)
            {
                item.Quantity -= quantity;
                await _repo.UpdateAsync(item);
            }

            var result = _mapper.Map<InventoryItemDto>(target);
            if (campaignId != null && clientId != null)
            {
                if (sourceRemoved)
                    await _realtime.BroadcastInventoryItemRemoved(campaignId, characterId.ToString(), itemId.ToString(), clientId);
                else
                    await _realtime.BroadcastInventoryItemUpdated(campaignId, characterId.ToString(), _mapper.Map<InventoryItemDto>(item), clientId);

                if (targetIsNew)
                    await _realtime.BroadcastInventoryItemAdded(campaignId, dto.TargetCharacterId.ToString(), result, clientId);
                else
                    await _realtime.BroadcastInventoryItemUpdated(campaignId, dto.TargetCharacterId.ToString(), result, clientId);
            }

            return result;
        }

        public async Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid? tokenId, Guid pinId, Guid requesterId, string? clientId)
        {
            var pin = await _pinRepo.FetchByIdAsync(pinId)
                ?? throw new AppException("Épingle introuvable.", 404);

            if (!pin.IsPickupable)
                throw new AppException("Cette épingle ne peut pas être ramassée.", 400);

            var item = new InventoryItem
            {
                CharacterId = characterId,
                TokenId = await ResolveScopeAsync(characterId, tokenId),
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

        /// <summary>New tokens of a character whose tokens keep their own inventory: each gets a copy of the character's items.</summary>
        public async Task CopyTemplateToTokensAsync(Character character, IEnumerable<Guid> tokenIds)
        {
            if (character.TokensShareInventory) return;
            var template = await _repo.GetByScopeAsync(character.Id, null);
            if (template.Count == 0) return;
            var copies = tokenIds.SelectMany(tokenId => template.Select(i => CopyOf(i, character.Id, tokenId, i.Quantity))).ToList();
            await _repo.CreateRangeAsync(copies);
        }

        /// <summary>
        /// The character switched how its tokens use the inventory. Now separate: every placed token
        /// without items gets a copy of the character's. Now shared: the tokens' items join the
        /// character's, identical items merged (quantities added) — nothing is lost.
        /// </summary>
        public async Task ApplyShareModeAsync(Character character)
        {
            if (!character.TokensShareInventory)
            {
                var tokens = await _tokenRepo.FetchAllTokenByCharacterIdAsync(character.Id);
                var owned = (await _repo.GetTokenItemsByCharacterAsync(character.Id)).Select(i => i.TokenId).ToHashSet();
                await CopyTemplateToTokensAsync(character, tokens.Where(t => !owned.Contains(t.Id)).Select(t => t.Id));
                return;
            }

            var shared = (await _repo.GetByScopeAsync(character.Id, null)).ToList();
            foreach (var item in await _repo.GetTokenItemsByCharacterAsync(character.Id))
            {
                var same = shared.FirstOrDefault(i => SameItem(i, item));
                if (same != null)
                {
                    same.Quantity += item.Quantity;
                    await _repo.UpdateAsync(same);
                    await _repo.DeleteAsync(item);
                }
                else
                {
                    item.TokenId = null;
                    await _repo.UpdateAsync(item);
                    shared.Add(item);
                }
            }
        }

        private static void CheckAccess(InventoryItem item, Guid requesterId)
        {
            bool ownsCharacter = item.Character?.Owner?.Id == requesterId;
            bool isWorldOwner = item.Character?.Campaign?.World?.Owner?.Id == requesterId;
            // GM of any campaign the character takes part in (shared character: origin or link).
            bool isGM = (item.Character?.Campaign?.CampaignUserRoles?
                .Any(r => r.UserId == requesterId && r.Name == CampaignRole.GameMaster) ?? false)
                || (item.Character?.CampaignLinks?.Any(l => l.Campaign?.CampaignUserRoles?
                    .Any(r => r.UserId == requesterId && r.Name == CampaignRole.GameMaster) ?? false) ?? false);

            if (!ownsCharacter && !isWorldOwner && !isGM)
                throw new AppException("Accès refusé.", 403);
        }
    }
}
