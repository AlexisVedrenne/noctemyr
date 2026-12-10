using AutoMapper;
using Noctaris.DTOs.Inventory;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.InventoryRepo;
using Noctaris.Repositories.MapPinRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.InventoryService
{
    /// <summary>
    /// Inventories. A character's items have TokenId and CampaignCharacterId null. When the character's
    /// tokens do not share the inventory (TokensShareInventory = false), each token has its own items
    /// (TokenId set), copied from the template when the token is placed. A shared character's campaign
    /// that turned the sync off has its own items (CampaignCharacterId set), which are then its template.
    /// Every call resolves to the inventory actually used: the token's, else the campaign version's.
    /// </summary>
    public class InventoryService : IInventoryService
    {
        private readonly IInventoryRepository _repo;
        private readonly IMapPinRepository _pinRepo;
        private readonly ITokenRepository _tokenRepo;
        private readonly ICharacterRepository _characters;
        private readonly ICharacterViewResolver _views;
        private readonly ICampaignAccessService _access;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public InventoryService(IInventoryRepository repo, IMapPinRepository pinRepo, ITokenRepository tokenRepo, ICharacterRepository characters,
            ICharacterViewResolver views, ICampaignAccessService access, IMapper mapper, IRealtimeNotifier realtime)
        {
            _repo = repo;
            _pinRepo = pinRepo;
            _tokenRepo = tokenRepo;
            _characters = characters;
            _views = views;
            _access = access;
            _mapper = mapper;
            _realtime = realtime;
        }

        /// <summary>One inventory: a token's own (TokenId), a campaign's copy (LinkId), or the character's (both null).</summary>
        private readonly record struct Scope(Guid? TokenId, Guid? LinkId)
        {
            public bool Holds(InventoryItem i) => i.TokenId == TokenId && i.CampaignCharacterId == LinkId;
        }

        /// <summary>
        /// Inventory used for this character: the token's own one when the token's campaign version keeps
        /// one per token, else that campaign version's (its copy when unsynced, else the character's).
        /// Without a token, the campaign of the action (null = the character's origin).
        /// </summary>
        private async Task<Scope> ResolveScopeAsync(Guid characterId, Guid? tokenId, Guid? campaignId)
        {
            var character = await _characters.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            if (tokenId is Guid tid)
            {
                var token = await _tokenRepo.FetchTokenByIdAsync(tid)
                    ?? throw new AppException("Token introuvable.", 404);
                if (token.Character?.Id != characterId)
                    throw new AppException("Ce jeton n'appartient pas à ce personnage.", 400);
                var tokenVersion = await _views.ForCampaignAsync(character, await _access.GetCampaignIdForTokenAsync(tid));
                return tokenVersion.Fields.TokensShareInventory
                    ? new Scope(null, tokenVersion.Link?.Id)
                    : new Scope(token.Id, null);
            }
            var version = await _views.ForCampaignAsync(character, campaignId ?? character.Campaign.Id);
            return new Scope(null, version.Link?.Id);
        }

        /// <summary>Campaigns that show this item: its token's, its campaign copy's, or every campaign using the character's.</summary>
        private async Task<List<Guid>> CampaignsOfAsync(InventoryItem item)
        {
            if (item.TokenId is Guid tokenId)
                return new List<Guid> { await _access.GetCampaignIdForTokenAsync(tokenId) };
            var character = item.Character ?? await _characters.FetchCharacterByIdAsync(item.CharacterId);
            if (character == null) return new List<Guid>();
            if (item.CampaignCharacterId is Guid linkId)
            {
                var link = (await _characters.FetchLinksByCharacterAsync(character.Id)).FirstOrDefault(l => l.Id == linkId);
                return link == null ? new List<Guid>() : new List<Guid> { link.CampaignId };
            }
            return await _views.CampaignIdsAsync(new CharacterVersion(character, null));
        }

        /// <summary>An item edited from a campaign must be one that campaign shows (no reaching into another campaign's copy).</summary>
        private async Task<List<Guid>> EnsureShownInAsync(InventoryItem item, Guid? campaignId)
        {
            var campaigns = await CampaignsOfAsync(item);
            var context = campaignId ?? item.Character?.Campaign?.Id;
            if (context is Guid c && !campaigns.Contains(c))
                throw new AppException("Objet introuvable.", 404);
            return campaigns;
        }

        private static bool SameItem(InventoryItem a, InventoryItem b) =>
            a.Name == b.Name && a.Description == b.Description && a.ImageMediaFileId == b.ImageMediaFileId;

        private static InventoryItem CopyOf(InventoryItem item, Guid characterId, Scope scope, int quantity) => new()
        {
            CharacterId = characterId,
            TokenId = scope.TokenId,
            CampaignCharacterId = scope.LinkId,
            Name = item.Name,
            Description = item.Description,
            Quantity = quantity,
            ImageMediaFileId = item.ImageMediaFileId,
            SourcePinId = item.SourcePinId,
            SourcePinType = item.SourcePinType,
            CreatedAt = DateTime.UtcNow,
        };

        public async Task<ICollection<InventoryItemDto>> GetInventoryAsync(Guid characterId, Guid? tokenId, Guid? campaignId)
        {
            var scope = await ResolveScopeAsync(characterId, tokenId, campaignId);
            var items = await _repo.GetByScopeAsync(characterId, scope.TokenId, scope.LinkId);
            return _mapper.Map<ICollection<InventoryItemDto>>(items);
        }

        public async Task<InventoryItemDto> AddItemAsync(Guid characterId, Guid? tokenId, Guid? campaignId, Guid requesterId, CreateInventoryItemDto dto, string? clientId)
        {
            // Auth check done at controller level via character ownership
            var scope = await ResolveScopeAsync(characterId, tokenId, campaignId);
            var item = new InventoryItem
            {
                CharacterId = characterId,
                TokenId = scope.TokenId,
                CampaignCharacterId = scope.LinkId,
                Name = dto.Name,
                Description = dto.Description,
                Quantity = Math.Max(1, dto.Quantity),
                ImageMediaFileId = dto.ImageMediaFileId,
                SourcePinId = dto.SourcePinId,
                CreatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(item);
            var result = _mapper.Map<InventoryItemDto>(created);

            if (clientId != null)
                foreach (var campaign in await CampaignsOfAsync(created))
                    await _realtime.BroadcastInventoryItemAdded(campaign.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        public async Task<InventoryItemDto> UpdateItemAsync(Guid characterId, Guid itemId, Guid? campaignId, Guid requesterId, CreateInventoryItemDto dto, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);
            var campaigns = await EnsureShownInAsync(item, campaignId);

            item.Name = dto.Name;
            item.Description = dto.Description;
            item.Quantity = Math.Max(1, dto.Quantity);
            item.ImageMediaFileId = dto.ImageMediaFileId;

            await _repo.UpdateAsync(item);
            var result = _mapper.Map<InventoryItemDto>(item);

            if (clientId != null)
                foreach (var campaign in campaigns)
                    await _realtime.BroadcastInventoryItemUpdated(campaign.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        public async Task DeleteItemAsync(Guid characterId, Guid itemId, Guid? campaignId, Guid requesterId, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);
            var campaigns = await EnsureShownInAsync(item, campaignId);

            await _repo.DeleteAsync(item);

            if (clientId != null)
                foreach (var campaign in campaigns)
                    await _realtime.BroadcastInventoryItemRemoved(campaign.ToString(), characterId.ToString(), itemId.ToString(), clientId);
        }

        /// <summary>
        /// Gives all or part of a stack to another inventory (a token's own one when the target does not
        /// share). Joins an identical item there (quantities added). Broadcasts the source change
        /// (removed / updated) then the target change (added / updated).
        /// <paramref name="campaignId"/> = campaign where the gift happens (both characters are in it).
        /// </summary>
        public async Task<InventoryItemDto> GiveItemAsync(Guid characterId, Guid itemId, Guid campaignId, GiveInventoryItemDto dto, Guid requesterId, string? clientId)
        {
            var item = await _repo.GetByIdAsync(itemId)
                ?? throw new AppException("Objet introuvable.", 404);

            if (item.CharacterId != characterId)
                throw new AppException("Cet objet n'appartient pas à ce personnage.", 400);

            CheckAccess(item, requesterId);
            var sourceCampaigns = await EnsureShownInAsync(item, campaignId);

            var quantity = dto.Quantity ?? item.Quantity;
            if (quantity < 1 || quantity > item.Quantity)
                throw new AppException("La quantité à donner doit être comprise entre 1 et la quantité possédée.", 400);

            var targetScope = await ResolveScopeAsync(dto.TargetCharacterId, dto.TargetTokenId, campaignId);
            if (dto.TargetCharacterId == item.CharacterId && targetScope.Holds(item))
                throw new AppException("L'objet est déjà dans cet inventaire.", 400);

            var whole = quantity == item.Quantity;
            var existing = (await _repo.GetByScopeAsync(dto.TargetCharacterId, targetScope.TokenId, targetScope.LinkId)).FirstOrDefault(i => SameItem(i, item));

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
                item.TokenId = targetScope.TokenId;
                item.CampaignCharacterId = targetScope.LinkId;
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
            if (clientId != null)
            {
                foreach (var campaign in sourceCampaigns.Select(c => c.ToString()))
                {
                    if (sourceRemoved)
                        await _realtime.BroadcastInventoryItemRemoved(campaign, characterId.ToString(), itemId.ToString(), clientId);
                    else
                        await _realtime.BroadcastInventoryItemUpdated(campaign, characterId.ToString(), _mapper.Map<InventoryItemDto>(item), clientId);
                }

                foreach (var campaign in (await CampaignsOfAsync(target)).Select(c => c.ToString()))
                {
                    if (targetIsNew)
                        await _realtime.BroadcastInventoryItemAdded(campaign, dto.TargetCharacterId.ToString(), result, clientId);
                    else
                        await _realtime.BroadcastInventoryItemUpdated(campaign, dto.TargetCharacterId.ToString(), result, clientId);
                }
            }

            return result;
        }

        public async Task<InventoryItemDto> PickupPinAsync(Guid characterId, Guid? tokenId, Guid campaignId, Guid pinId, Guid requesterId, string? clientId)
        {
            var pin = await _pinRepo.FetchByIdAsync(pinId)
                ?? throw new AppException("Épingle introuvable.", 404);

            if (!pin.IsPickupable)
                throw new AppException("Cette épingle ne peut pas être ramassée.", 400);

            var scope = await ResolveScopeAsync(characterId, tokenId, campaignId);
            var item = new InventoryItem
            {
                CharacterId = characterId,
                TokenId = scope.TokenId,
                CampaignCharacterId = scope.LinkId,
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

            if (clientId != null)
                foreach (var campaign in await CampaignsOfAsync(withChar ?? created))
                    await _realtime.BroadcastInventoryItemAdded(campaign.ToString(), characterId.ToString(), result, clientId);

            return result;
        }

        /// <summary>New tokens of a character version whose tokens keep their own inventory: each gets a copy of the version's items.</summary>
        public async Task CopyTemplateToTokensAsync(CharacterVersion version, IEnumerable<Guid> tokenIds)
        {
            if (version.Fields.TokensShareInventory) return;
            var characterId = version.Character.Id;
            var template = await _repo.GetByScopeAsync(characterId, null, version.Link?.Id);
            if (template.Count == 0) return;
            var copies = tokenIds.SelectMany(tokenId => template.Select(i => CopyOf(i, characterId, new Scope(tokenId, null), i.Quantity))).ToList();
            await _repo.CreateRangeAsync(copies);
        }

        /// <summary>
        /// A character version switched how its tokens use the inventory (only the tokens of the
        /// campaigns using that version). Now separate: every placed token without items gets a copy of
        /// the version's. Now shared: the tokens' items join the version's, identical items merged
        /// (quantities added) — nothing is lost.
        /// </summary>
        public async Task ApplyShareModeAsync(CharacterVersion version)
        {
            var characterId = version.Character.Id;
            var tokenIds = new List<Guid>();
            foreach (var campaignId in await _views.CampaignIdsAsync(version))
                tokenIds.AddRange((await _tokenRepo.FetchAllTokenByCharacterIdAsync(characterId, campaignId)).Select(t => t.Id));
            var tokenItems = await _repo.GetTokenItemsAsync(characterId, tokenIds);

            if (!version.Fields.TokensShareInventory)
            {
                var owned = tokenItems.Select(i => i.TokenId).ToHashSet();
                await CopyTemplateToTokensAsync(version, tokenIds.Where(t => !owned.Contains(t)));
                return;
            }

            var shared = (await _repo.GetByScopeAsync(characterId, null, version.Link?.Id)).ToList();
            foreach (var item in tokenItems)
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
                    item.CampaignCharacterId = version.Link?.Id;
                    await _repo.UpdateAsync(item);
                    shared.Add(item);
                }
            }
        }

        /// <summary>Sync turned off in a campaign: its copy of the inventory starts from the character's items.</summary>
        public async Task CopyReferenceToLinkAsync(Character character, CampaignCharacter link)
        {
            var reference = await _repo.GetByScopeAsync(character.Id, null, null);
            if (reference.Count == 0) return;
            await _repo.CreateRangeAsync(reference.Select(i => CopyOf(i, character.Id, new Scope(null, link.Id), i.Quantity)).ToList());
        }

        /// <summary>Sync turned back on: the campaign's own items are dropped.</summary>
        public async Task DropLinkItemsAsync(CampaignCharacter link)
        {
            foreach (var item in await _repo.GetByScopeAsync(link.CharacterId, null, link.Id))
                await _repo.DeleteAsync(item);
        }

        /// <summary>
        /// Sync turned back on: these tokens follow the reference version's inventory mode. Shared: their
        /// own items are dropped (the campaign's copy is abandoned, as confirmed). Separate: tokens
        /// without items get a copy of the reference's.
        /// </summary>
        public async Task AlignCampaignTokensAsync(CharacterVersion version, IReadOnlyCollection<Guid> tokenIds)
        {
            var tokenItems = await _repo.GetTokenItemsAsync(version.Character.Id, tokenIds);
            if (version.Fields.TokensShareInventory)
            {
                foreach (var item in tokenItems)
                    await _repo.DeleteAsync(item);
                return;
            }
            var owned = tokenItems.Select(i => i.TokenId).ToHashSet();
            await CopyTemplateToTokensAsync(version, tokenIds.Where(t => !owned.Contains(t)));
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
