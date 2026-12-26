using Noctaris.DTOs.GameSystem;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Helpers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Combat;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.CharacterService
{
    /// <summary>Writes character sheets: the character's, a campaign's copy or a token's own.</summary>
    public interface ICharacterSheetService
    {
        // campaignId = campaign of the action (its settings and status apply); null = the character's origin.
        Task<SheetUpdateResultDto> UpdateSheet(Guid characterId, Guid? tokenId, Guid? campaignId, string patchJson, Guid userId, string? originClientId);
        /// <summary>
        /// Writes a sheet patch (token's own sheet when the character does not share it, else the character's)
        /// and broadcasts it. No permission check: callers check first.
        /// </summary>
        Task<SheetUpdateResultDto> ApplySheetPatchAsync(Character character, Token? token, Guid campaignId, string gameSystemKey, string? gameSystemConfig, string patchJson, string? originClientId);
    }

    public class CharacterSheetService : ICharacterSheetService
    {
        private readonly ICharacterRepository _characterRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IWorldRepository _worldRepository;
        private readonly ITokenRepository _tokenRepository;
        private readonly IRealtimeNotifier _realtime;
        private readonly GameSystemRegistry _gameSystemRegistry;
        private readonly ICharacterViewResolver _views;
        private readonly CharacterBroadcaster _broadcaster;
        private readonly CombatHpMirror _combatHp;

        public CharacterSheetService(ICharacterRepository characterRepository, ICampaignRepository campaignRepository, IWorldRepository worldRepository, ITokenRepository tokenRepository, IRealtimeNotifier realtime, GameSystemRegistry gameSystemRegistry, ICharacterViewResolver views, CharacterBroadcaster broadcaster, CombatHpMirror combatHp)
        {
            _combatHp = combatHp;
            _characterRepository = characterRepository;
            _campaignRepository = campaignRepository;
            _worldRepository = worldRepository;
            _tokenRepository = tokenRepository;
            _realtime = realtime;
            _gameSystemRegistry = gameSystemRegistry;
            _views = views;
            _broadcaster = broadcaster;
        }

        public async Task<SheetUpdateResultDto> UpdateSheet(Guid characterId, Guid? tokenId, Guid? campaignId, string patchJson, Guid userId, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null)
                throw new AppException("Personnage introuvable.", 404);

            // Campagne de l'action : ses réglages et son statut s'appliquent (perso partagé).
            var contextId = campaignId ?? character.Campaign.Id;
            if (!await _characterRepository.ExistsInCampaignAsync(character.Id, contextId))
                throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);

            // Token ciblé : seulement s'il appartient bien à ce personnage et à cette campagne. Ignoré
            // si le perso partage sa fiche (les clients envoient toujours le tokenId quand ils en ont un).
            var version = await _views.ForCampaignAsync(character, contextId);
            Token? token = null;
            if (tokenId.HasValue && !version.Fields.TokensShareSheet)
            {
                token = await _tokenRepository.FetchTokenInCampaignAsync(tokenId.Value, contextId);
                if (token == null || token.Character?.Id != character.Id)
                    throw new AppException("Token introuvable pour ce personnage.", 404);
            }

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(contextId);
            if (campaign == null)
                throw new AppException("Campagne introuvable.", 404);

            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            var isMj = world?.Owner?.Id == userId ||
                       (await _campaignRepository.GetUserRoleAsync(campaign.Id, userId))?.Name == CampaignRole.GameMaster;

            if (!isMj)
            {
                if (character.Owner?.Id != userId)
                    throw new AppException("Vous ne pouvez pas modifier la fiche d'un personnage qui ne vous appartient pas.", 403);

                var settings = CampaignSettingsHelper.Parse(campaign.SettingsJson);
                if (!settings.Permissions.PlayersCanEditCharacters)
                    throw new AppException("La modification des fiches personnages est désactivée pour les joueurs.", 403);

                CampaignPlayState.EnsurePlayerCanAct(campaign.Status, PlayerActionScope.Character);
            }

            var result = await ApplySheetPatchAsync(character, token, campaign.Id, campaign.GameSystemKey, campaign.GameSystemConfig, patchJson, originClientId);
            await _combatHp.FollowSheetAsync(character, token);
            return result;
        }

        public async Task<SheetUpdateResultDto> ApplySheetPatchAsync(Character character, Token? token, Guid campaignId, string gameSystemKey, string? gameSystemConfig, string patchJson, string? originClientId)
        {
            var gameSystem = _gameSystemRegistry.Get(gameSystemKey);
            // The sheet this campaign uses: its copy when it turned the sync off, else the character's.
            var version = await _views.ForCampaignAsync(character, campaignId);
            var v = version.Fields;
            if (v.TokensShareSheet) token = null;

            if (token != null)
            {
                // Copie absente (token posé avant le passage en non lié) : on part de la fiche du perso.
                token.SheetData = gameSystem.ComputeSheet(token.SheetData ?? v.SheetData, patchJson, gameSystemConfig);
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);

                // Always broadcast: it also invalidates the stage snapshot cache (a caller without
                // X-Client-Id used to leave other clients and the cache with the old sheet).
                await _realtime.BroadcastTokenSheetUpdated(campaignId, token, version, originClientId ?? string.Empty);

                return new SheetUpdateResultDto { CharacterId = character.Id, TokenId = token.Id, SheetData = token.SheetData };
            }

            v.SheetData = gameSystem.ComputeSheet(v.SheetData, patchJson, gameSystemConfig);
            character.UpdatedAt = DateTime.UtcNow;

            await _views.SaveAsync(version);
            if (version.Link != null) await _characterRepository.UpdateCharacterAsync(character);

            // Every campaign that reads this sheet (one copy, or the origin and the synced ones).
            await _broadcaster.SendUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);

            return new SheetUpdateResultDto { CharacterId = character.Id, SheetData = v.SheetData };
        }
    }
}
