using Noctaris.Mappers;
using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.EncounterRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Access;
using Noctaris.Services.InventoryService;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.CharacterService
{
    /// <summary>
    /// Characters shared across the campaigns of a world (documents/feature-personnages-partages.md):
    /// add one to another campaign, take it out of one, move its origin when that campaign goes.
    /// </summary>
    public interface ICharacterSharingService
    {
        /// <summary>Characters of the world the user may add to this campaign (GM of one of their campaigns, or world owner).</summary>
        Task<List<AvailableCharacterDto>> FetchAvailableAsync(Guid campaignId, Guid userId);
        Task<CharacterDto> AddToCampaignAsync(Guid campaignId, Guid characterId, AddCharacterToCampaignDto dto, Guid userId, string originClientId);
        Task RemoveFromCampaignAsync(Guid campaignId, Guid characterId, string originClientId);
        /// <summary>Before a campaign is deleted: its shared characters move to another of their campaigns.</summary>
        Task RehomeCharactersOfAsync(Guid campaignId);
        /// <summary>CharacterUpdated to each of these campaigns, each with its own version.</summary>
        Task BroadcastCharacterAsync(Character character, IEnumerable<Guid> campaignIds);
        /// <summary>Turns the sync of a shared character on / off in a campaign other than its origin.</summary>
        Task<CharacterDto> SetSyncAsync(Guid characterId, Guid campaignId, bool isSynced, string? originClientId);
    }

    public class CharacterSharingService : ICharacterSharingService
    {
        private readonly ICharacterRepository _characters;
        private readonly ICampaignRepository _campaigns;
        private readonly ICampaignAccessService _access;
        private readonly ITokenRepository _tokens;
        private readonly IEncounterRepository _encounters;
        private readonly ICharacterViewResolver _views;
        private readonly IRealtimeNotifier _realtime;
        private readonly IInventoryService _inventory;
        private readonly CharacterBroadcaster _broadcaster;

        public CharacterSharingService(ICharacterRepository characters, ICampaignRepository campaigns, ICampaignAccessService access,
            ITokenRepository tokens, IEncounterRepository encounters, ICharacterViewResolver views, IRealtimeNotifier realtime,
            IInventoryService inventory, CharacterBroadcaster broadcaster)
        {
            _characters = characters;
            _campaigns = campaigns;
            _access = access;
            _tokens = tokens;
            _encounters = encounters;
            _views = views;
            _realtime = realtime;
            _inventory = inventory;
            _broadcaster = broadcaster;
        }

        public async Task<List<AvailableCharacterDto>> FetchAvailableAsync(Guid campaignId, Guid userId)
        {
            var campaign = await _campaigns.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            var characters = await _characters.FetchAllByWorldAsync(campaign.WorldId);
            var campaignsOf = await _characters.FetchCampaignsOfAsync(characters.Select(c => c.Id));
            var members = (await _campaigns.FetchAllUserRolesInCampaign(campaignId)).Select(r => r.UserId).ToHashSet();
            var worldOwner = (await _campaigns.GetWorldOwnerAsync(campaignId))?.Id;

            // GM of which campaigns of this world: only their characters are offered (another GM's NPCs stay hidden).
            var gmOf = new Dictionary<Guid, bool>();
            async Task<bool> IsGm(Guid id)
            {
                if (!gmOf.TryGetValue(id, out var gm))
                    gmOf[id] = gm = await _access.IsGameMasterAsync(id, userId);
                return gm;
            }

            var result = new List<AvailableCharacterDto>();
            foreach (var character in characters)
            {
                var of = campaignsOf.GetValueOrDefault(character.Id) ?? new();
                if (of.Any(c => c.Id == campaignId)) continue;
                var visible = false;
                foreach (var c in of)
                    if (await IsGm(c.Id)) { visible = true; break; }
                if (!visible) continue;

                result.Add(new AvailableCharacterDto
                {
                    Id = character.Id,
                    Name = character.Name,
                    Type = character.Type.ToCharacterTypeDto(),
                    MediaFileId = character.MediaFileId,
                    TokenMediaFileId = character.TokenMediaFileId,
                    Owner = character.Owner == null ? null : character.Owner.ToOwnerDto(),
                    Campaigns = of.Select(c => new CharacterCampaignDto { Id = c.Id, Name = c.Name, IsOrigin = c.IsOrigin }).ToList(),
                    GameSystemKey = character.Campaign.GameSystemKey,
                    SameGameSystem = character.Campaign.GameSystemKey == campaign.GameSystemKey,
                    OwnerIsMember = character.Owner == null || members.Contains(character.Owner.Id) || character.Owner.Id == worldOwner,
                });
            }
            return result.OrderBy(r => r.Name).ToList();
        }

        public async Task<CharacterDto> AddToCampaignAsync(Guid campaignId, Guid characterId, AddCharacterToCampaignDto dto, Guid userId, string originClientId)
        {
            var campaign = await _campaigns.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            var character = await _characters.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            var origin = await _campaigns.FetchCampaignByIdAsync(character.Campaign.Id)
                ?? throw new AppException("Campagne introuvable.", 404);

            if (origin.WorldId != campaign.WorldId)
                throw new AppException("Ce personnage n'appartient pas à cet univers.", 400);

            var campaignIds = await _characters.FetchCampaignIdsAsync(characterId);
            // Only from a campaign the user runs: another GM's characters stay hidden (404, not 403).
            var runsOne = false;
            foreach (var id in campaignIds)
                if (await _access.IsGameMasterAsync(id, userId)) { runsOne = true; break; }
            if (!runsOne)
                throw new AppException("Personnage introuvable.", 404);

            if (campaignIds.Contains(campaignId))
                throw new AppException("Ce personnage est déjà dans cette campagne.", 409);
            if (origin.GameSystemKey != campaign.GameSystemKey)
                throw new AppException("Ce personnage utilise un autre système de jeu que cette campagne.", 400);

            if (dto.FolderId is Guid folderId)
            {
                var folder = await _characters.FetchFolderByIdAsync(folderId);
                if (folder == null || folder.CampaignId != campaignId)
                    throw new AppException("Dossier introuvable dans cette campagne.", 404);
            }

            // Owner not in the campaign: added as a player on request (else the character is here
            // without them being able to play it).
            var playersChanged = false;
            if (dto.AddOwnerAsPlayer && character.Owner is { } owner && !await _access.IsMemberAsync(campaignId, owner.Id))
            {
                await _campaigns.AddPlayerAsync(campaign, owner, CampaignRole.Player);
                playersChanged = true;
            }

            var link = new CampaignCharacter
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                CharacterId = characterId,
                FolderId = dto.FolderId,
                AddedAt = DateTime.UtcNow,
                IsSynced = true,
            };
            // Starting copy, unused while synced (filled again when the sync is turned off).
            CharacterSplitFields.Copy(character, link);
            await _characters.CreateLinkAsync(link);

            if (playersChanged)
                await _realtime.BroadcastCampaignPlayersChanged(campaignId.ToString());

            var result = character.ToCharacterDto();
            await _views.ApplyAsync([result], campaignId);
            await _realtime.BroadcastCharacterCreated(campaignId.ToString(), result, originClientId);
            // Its other campaigns: the list of campaigns changed (shared badge).
            await _broadcaster.SendUpdatedAsync(character, campaignIds, originClientId);
            return result;
        }

        public async Task RemoveFromCampaignAsync(Guid campaignId, Guid characterId, string originClientId)
        {
            var character = await _characters.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            var campaignIds = await _characters.FetchCampaignIdsAsync(characterId);
            if (!campaignIds.Contains(campaignId))
                throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);
            if (campaignIds.Count == 1)
                throw new AppException("Ce personnage n'est que dans cette campagne : supprimez-le.", 400);

            // This campaign's tokens (their own sheets and items go with them) and encounter entries.
            foreach (var token in await _tokens.FetchAllTokenByCharacterIdAsync(characterId, campaignId))
            {
                await _tokens.DeleteTokenAsync(token);
                await _realtime.BroadcastTokenDeleted(token.StageId.ToString(), token.Id.ToString(), string.Empty);
            }
            await _encounters.DeleteEntriesForCharacterAsync(campaignId, characterId);

            if (character.Campaign.Id == campaignId)
                await RehomeAsync(character);
            else
            {
                var link = await _characters.FetchLinkAsync(characterId, campaignId);
                if (link != null) await _characters.DeleteLinkAsync(link);
            }

            await _realtime.BroadcastCharacterDeleted(campaignId.ToString(), characterId.ToString(), originClientId);
            await _broadcaster.SendUpdatedAsync(character, campaignIds.Where(id => id != campaignId), originClientId);
        }

        public async Task RehomeCharactersOfAsync(Guid campaignId)
        {
            foreach (var character in await _characters.FetchSharedOriginCharactersAsync(campaignId))
            {
                var others = (await _characters.FetchCampaignIdsAsync(character.Id)).Where(id => id != campaignId).ToList();
                await RehomeAsync(character);
                await _broadcaster.SendUpdatedAsync(character, others, string.Empty);
            }
        }

        /// <summary>New origin: the oldest synced link (the reference version stays), else the oldest link (its copy is promoted).</summary>
        private async Task RehomeAsync(Character character)
        {
            var links = await _characters.FetchLinksByCharacterAsync(character.Id);
            var next = links.FirstOrDefault(l => l.IsSynced) ?? links.First();
            await _characters.RehomeAsync(character, next);
        }

        public Task BroadcastCharacterAsync(Character character, IEnumerable<Guid> campaignIds)
            => _broadcaster.SendUpdatedAsync(character, campaignIds, string.Empty);

        public async Task<CharacterDto> SetSyncAsync(Guid characterId, Guid campaignId, bool isSynced, string? originClientId)
        {
            var character = await _characters.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            if (character.Campaign.Id == campaignId)
                throw new AppException("La campagne d'origine porte la version de référence du personnage.", 400);
            var link = await _characters.FetchLinkAsync(characterId, campaignId)
                ?? throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);

            if (link.IsSynced != isSynced)
            {
                if (!isSynced)
                {
                    // Turned off: this campaign starts from a copy of the reference version.
                    CharacterSplitFields.Copy(character, link);
                    link.IsSynced = false;
                    await _characters.UpdateLinkAsync(link);
                    await _inventory.CopyReferenceToLinkAsync(character, link);
                }
                else
                {
                    // Turned back on: this campaign's copy and items are dropped, its tokens follow
                    // the reference version's modes again.
                    link.IsSynced = true;
                    await _characters.UpdateLinkAsync(link);
                    await _inventory.DropLinkItemsAsync(link);
                    await ApplyModesToCampaignTokensAsync(character, campaignId);
                }
            }

            var dto = character.ToCharacterDto();
            await _views.ApplyAsync([dto], campaignId);
            await _realtime.BroadcastCharacterUpdated(campaignId.ToString(), dto, originClientId ?? string.Empty);
            return dto;
        }

        /// <summary>After a re-sync: the campaign's tokens use the reference version's sheet and inventory modes.</summary>
        private async Task ApplyModesToCampaignTokensAsync(Character character, Guid campaignId)
        {
            var tokens = await _tokens.FetchAllTokenByCharacterIdAsync(character.Id, campaignId);
            foreach (var token in tokens)
            {
                var next = character.TokensShareSheet ? null : (token.SheetData ?? character.SheetData);
                if (next == token.SheetData) continue;
                token.SheetData = next;
                token.UpdatedAt = DateTime.UtcNow;
                await _tokens.UpdateTokenAsync(token);
                await _realtime.BroadcastTokenSheetUpdated(token.StageId.ToString(), token.Id.ToString(), token.SheetData, string.Empty);
            }
            await _inventory.AlignCampaignTokensAsync(new CharacterVersion(character, null), tokens.Select(t => t.Id).ToList());
        }
    }
}
