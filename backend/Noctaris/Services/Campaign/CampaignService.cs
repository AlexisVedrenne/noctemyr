using Noctaris.Mappers;
using Noctaris.GameSystems;
using System.Text.RegularExpressions;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Text.Json;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Services.Realtime;
using Noctaris.Services.GameSystemDefinitions;
using Noctaris.Services.CharacterService;
using Noctaris.Services.MediaService;

namespace Noctaris.Services.CampaignService
{
    public class CampaignService : ICampaignService
    {
        private readonly ICampaignRepository _campaignRepository;
        private readonly IWorldRepository _worldRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICharacterRepository _characterRepository;
        private readonly IRealtimeNotifier _realtime;
        private readonly IGameSystemDefinitionService _gameSystems;
        private readonly ICharacterSharingService _sharing;
        private readonly IMediaCleanup _mediaCleanup;

        public CampaignService(ICampaignRepository campaignRepository, IWorldRepository worldRepository, IUserRepository userRepository, ICharacterRepository characterRepository, IRealtimeNotifier realtime, IGameSystemDefinitionService gameSystems,
            ICharacterSharingService sharing, GameSystemRegistry systems, IMediaCleanup mediaCleanup)
        {
            _mediaCleanup = mediaCleanup;
            _systems = systems;
            _sharing = sharing;
            _gameSystems = gameSystems;
            _campaignRepository = campaignRepository;
            _worldRepository = worldRepository;
            _userRepository = userRepository;
            _characterRepository = characterRepository;
            _realtime = realtime;
        }

        private readonly GameSystemRegistry _systems;
        private const int MaxPronounsLength = 40;
        private static readonly Regex HexColor = new(@"^#[0-9A-Fa-f]{6}$");

        /// <summary>A role name of the enum ("Player", "GameMaster", "Observer"); numbers and unknown names are refused.</summary>
        private static CampaignRole ParseRole(string? role)
        {
            if (string.IsNullOrWhiteSpace(role)) return CampaignRole.Player;
            if (int.TryParse(role, out _) || !Enum.TryParse<CampaignRole>(role, out var parsed) || !Enum.IsDefined(parsed))
                throw new AppException($"Rôle invalide : {role}.", 400);
            return parsed;
        }

        /// <summary>The world owner is GM of every campaign of the world: never removed nor given another role.</summary>
        private async Task<bool> IsWorldOwnerAsync(Guid campaignId, Guid userId)
            => (await _campaignRepository.GetWorldOwnerAsync(campaignId))?.Id == userId;

        private async Task<bool> IsAuthorizedToManage(Guid campaignId, Guid userId)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId);
            if (campaign == null) return false;
            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            if (world?.Owner?.Id == userId) return true;
            var role = await _campaignRepository.GetUserRoleAsync(campaignId, userId);
            return role?.Name == CampaignRole.GameMaster;
        }

        public async Task<CampaignDto> FetchCampaignById(Guid id, Guid userId)
        {
            if (!await _campaignRepository.IsCampaignAccessibleAsync(id, userId))
                throw new AppException("Accès refusé.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            return campaign.ToCampaignDto();
        }

        public async Task<Guid> CreateCampaign(CampaignDto campaignDto, Guid userId, bool english = false)
        {
            var campaign = new Campaign
            {
                Name = campaignDto.Name,
                Description = campaignDto.Description,
                GameSystemKey = !string.IsNullOrEmpty(campaignDto.GameSystemKey) ? campaignDto.GameSystemKey : "simple-jdr",
                AmbianceKey = AmbianceCatalog.Validate(campaignDto.AmbianceKey),
            };
            // Hidden, deprecated, code-less or unknown systems are not offered: the screen filters, the server decides.
            await _gameSystems.EnsureOfferableAsync(campaign.GameSystemKey);
            // A system with settings (generic) starts with its defaults, named in the GM's language; the GM changes them in the settings.
            campaign.GameSystemConfig = _systems.Get(campaign.GameSystemKey).DefaultConfig(english);
            var world = await _worldRepository.FetchWorldByIdAsync(campaignDto.World.Id)
                ?? throw new AppException("Cet univers n'existe pas.", 404);

            if (world.Owner.Id != userId)
                throw new AppException("Vous ne pouvez pas ajouter une campagne sur un monde qui ne vous appartient pas.", 403);

            campaign.World = world;
            return await _campaignRepository.CreateCampaignAsync(campaign);
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            var campaigns = await _campaignRepository.FetchAllByIdUserAsync(id);
            var sharedCampaign = await _campaignRepository.FetchAllSharedByIdUserAsync(id);
            return new
            {
                owned = campaigns.ToCampaignDtos(),
                shared = sharedCampaign.ToCampaignDtos()
            };
        }

        public async Task UpdateCampaign(CampaignDto campaignDto, Guid userId)
        {
            if (campaignDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni");

            if (!await IsAuthorizedToManage(campaignDto.Id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignDto.Id)
                ?? throw new AppException("Campagne introuvable.", 404);

            if (campaignDto.Name is not null)
            {
                var name = campaignDto.Name.Trim();
                if (name.Length == 0) throw new AppException("Le nom de la campagne est obligatoire.", 400);
                campaign.Name = name;
            }
            campaign.Description = campaignDto.Description;
            campaign.Tags = campaignDto.Tags ?? string.Empty;
            campaign.IsPublic = campaignDto.IsPublic;
            campaign.CoverId = campaignDto.CoverMediaFileId;
            // The sheets follow the system chosen at creation: it cannot change afterwards.
            if (!string.IsNullOrEmpty(campaignDto.GameSystemKey) && campaignDto.GameSystemKey != campaign.GameSystemKey)
                throw new AppException("Le système de jeu d'une campagne ne peut pas être changé.", 400);
            await _campaignRepository.UpdateCampaignAsync(campaign);
        }

        public async Task DeleteCampaign(Guid id, Guid userId)
        {
            if (id == Guid.Empty)
                throw new AppException("L'id doit être fourni");

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);

            if (world?.Owner?.Id != userId)
                throw new AppException("Vous n'êtes pas le propriétaire de cette campagne");

            // Its characters that also take part in another campaign move there instead of being deleted.
            await _sharing.RehomeCharactersOfAsync(id);
            await _mediaCleanup.DeleteWithMediaAsync(id, () => _campaignRepository.DeleteCampaignAsync(id));
        }

        public async Task AddPlayer(Guid campaignId, Guid playerId, Guid currentUserId, string? role)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("La campagne n'existe pas.", 404);

            var player = await _userRepository.GetByIdAsync(playerId)
                ?? throw new AppException("Ce joueur n'existe pas.");

            await AddMemberAsync(campaign, player, role);
        }

        public async Task AddPlayerByPseudo(Guid campaignId, string pseudo, Guid currentUserId, string? role)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("La campagne n'existe pas.", 404);

            var trimmed = pseudo.Trim();
            if (trimmed.Length == 0) throw new AppException("Indiquez le pseudo du joueur.", 400);
            var player = await _userRepository.GetByPseudoAsync(trimmed)
                ?? throw new AppException("Aucun utilisateur avec ce pseudo.", 404);

            await AddMemberAsync(campaign, player, role);
        }

        private async Task AddMemberAsync(Campaign campaign, User player, string? role)
        {
            var campaignRole = ParseRole(role);
            if (await IsWorldOwnerAsync(campaign.Id, player.Id) || await _campaignRepository.GetUserRoleAsync(campaign.Id, player.Id) is not null)
                throw new AppException("Ce joueur est déjà dans la campagne.", 409);

            await _campaignRepository.AddPlayerAsync(campaign, player, campaignRole);
            await _realtime.BroadcastCampaignPlayersChanged(campaign.Id.ToString());
        }

        public async Task RemovePlayer(Guid campaignId, Guid playerId, Guid currentUserId)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 403);
            if (await IsWorldOwnerAsync(campaignId, playerId))
                throw new AppException("Le propriétaire du monde reste MJ de ses campagnes.", 400);
            if (await _campaignRepository.GetUserRoleAsync(campaignId, playerId) is null)
                throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

            var characters = await _characterRepository.FetchAllByCampaignIdAsync(campaignId);
            var ownedCharacters = characters.Where(c => c?.Owner?.Id == playerId).ToList();
            // A shared character stays theirs while they are still a member of another of its campaigns.
            var released = new List<(Character Character, List<Guid> CampaignIds)>();
            foreach (var character in ownedCharacters)
            {
                var campaignIds = await _characterRepository.FetchCampaignIdsAsync(character.Id);
                var stillPlays = false;
                foreach (var other in campaignIds.Where(c => c != campaignId))
                    if (await _campaignRepository.GetUserRoleAsync(other, playerId) is not null) { stillPlays = true; break; }
                if (stillPlays) continue;
                character.Owner = null;
                character.UpdatedAt = DateTime.UtcNow;
                await _characterRepository.UpdateCharacterAsync(character);
                released.Add((character, campaignIds));
            }

            await _campaignRepository.RemovePlayerAsync(campaignId, playerId);

            // Their characters lose their owner on every open page (and in the stage snapshots),
            // in every campaign of the character.
            foreach (var (character, campaignIds) in released)
                await _sharing.BroadcastCharacterAsync(character, campaignIds);
            // The open game of the removed player stops receiving anything from this campaign
            // (cut first, so it does not get the player list change it may no longer read).
            await _realtime.RevokeCampaignAccessAsync(campaignId.ToString(), playerId.ToString());
            await _realtime.BroadcastCampaignPlayersChanged(campaignId.ToString());
        }

        public async Task UpdatePlayerRole(Guid campaignId, Guid playerId, Guid currentUserId, string role)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à modifier les rôles de cette campagne.", 403);
            if (await IsWorldOwnerAsync(campaignId, playerId))
                throw new AppException("Le propriétaire du monde reste MJ de ses campagnes.", 400);

            var campaignRole = ParseRole(role);
            var previous = (await _campaignRepository.GetUserRoleAsync(campaignId, playerId))?.Name;
            await _campaignRepository.UpdatePlayerRoleAsync(campaignId, playerId, campaignRole);
            await _realtime.BroadcastCampaignPlayersChanged(campaignId.ToString());
            // New role: their open game rejoins with it (GM / player sub-groups).
            if (previous != campaignRole)
                await _realtime.RefreshCampaignConnectionsAsync(campaignId.ToString(), playerId.ToString());
        }

        public async Task UpdatePlayerProfile(Guid campaignId, Guid playerId, Guid currentUserId, string? color, string? pronouns)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à modifier ce joueur.", 403);

            color = string.IsNullOrWhiteSpace(color) ? null : color.Trim();
            if (color is not null && !HexColor.IsMatch(color))
                throw new AppException("La couleur doit être au format #RRGGBB.", 400);
            pronouns = string.IsNullOrWhiteSpace(pronouns) ? null : pronouns.Trim();
            if (pronouns is not null && pronouns.Length > MaxPronounsLength)
                throw new AppException("Les pronoms ne doivent pas dépasser 40 caractères.", 400);

            // The world owner has no member row until they set a colour or pronouns: create it (GM).
            if (await _campaignRepository.GetUserRoleAsync(campaignId, playerId) is null && await IsWorldOwnerAsync(campaignId, playerId))
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                    ?? throw new AppException("Campagne introuvable.", 404);
                var owner = await _userRepository.GetByIdAsync(playerId)
                    ?? throw new AppException("Ce joueur n'existe pas.", 404);
                await _campaignRepository.AddPlayerAsync(campaign, owner, CampaignRole.GameMaster);
            }

            await _campaignRepository.UpdatePlayerProfileAsync(campaignId, playerId, color, pronouns);
            await _realtime.BroadcastCampaignPlayersChanged(campaignId.ToString());
        }

        public async Task<string> GetMyRole(Guid campaignId, Guid userId)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            if (world?.Owner?.Id == userId) return "Owner";

            var role = await _campaignRepository.GetUserRoleAsync(campaignId, userId);
            return role?.Name.ToString() ?? "Player";
        }

        public async Task<ICollection<CampaignPlayerDto>> FetchAllPlayerInCampaign(Guid campaignId, Guid userId)
        {
            if (!await _campaignRepository.IsCampaignAccessibleAsync(campaignId, userId))
                throw new AppException("Accès refusé.", 403);

            var roles = await _campaignRepository.FetchAllUserRolesInCampaign(campaignId);
            var result = roles.Select(r => new CampaignPlayerDto
            {
                Id = r.User.Id,
                Pseudo = r.User.Pseudo,
                FirstName = r.User.FirstName,
                LastName = r.User.LastName,
                CampaignRole = r.Name.ToString(),
                Color = r.Color,
                Pronouns = r.Pronouns,
            }).ToList();

            // The world owner is listed once, as "Owner" (GM of the campaign whatever their member row says).
            var worldOwner = await _campaignRepository.GetWorldOwnerAsync(campaignId);
            if (worldOwner != null)
            {
                var ownerRow = result.FirstOrDefault(p => p.Id == worldOwner.Id);
                if (ownerRow != null) ownerRow.CampaignRole = "Owner";
                else result.Add(new CampaignPlayerDto
                {
                    Id = worldOwner.Id,
                    Pseudo = worldOwner.Pseudo,
                    FirstName = worldOwner.FirstName,
                    LastName = worldOwner.LastName,
                    CampaignRole = "Owner",
                });
            }
            return result;
        }

        public async Task UpdateSettings(Guid id, CampaignSettingsDto dto, Guid userId, string originClientId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 403);
            if (dto.Combat.InitiativeMode is not ("auto" or "manual"))
                throw new AppException("Mode d'initiative invalide.", 400);

            var json = JsonSerializer.Serialize(dto);
            await _campaignRepository.UpdateSettingsAsync(id, json);
            await _realtime.BroadcastCampaignSettingsChanged(id.ToString(), json, originClientId);
        }

        public async Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier le statut de cette campagne.", 403);

            if (!Enum.TryParse<CampaignStatus>(status, out var newStatus))
                throw new AppException($"Statut invalide : {status}.", 400);

            await _campaignRepository.UpdateStatusAsync(id, newStatus);
            await _realtime.BroadcastCampaignStatusChanged(id.ToString(), status, originClientId);
        }

        /// <summary>
        /// Own route, not PUT campaign: the edit forms send partial campaigns and would erase it.
        /// Not broadcast: the ambiance only shows outside the game (home, invitation page), read when they open.
        /// </summary>
        public async Task UpdateCampaignAmbiance(Guid id, string? ambianceKey, Guid userId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier l'ambiance de cette campagne.", 403);
            await _campaignRepository.UpdateAmbianceAsync(id, AmbianceCatalog.Validate(ambianceKey));
        }

        /// <summary>
        /// Settings of the campaign's game system (generic: stats, gauges, dice), checked and cleaned by
        /// the system, then sent to every member (the sheets follow them). GM of the campaign only.
        /// </summary>
        public async Task<string> UpdateGameSystemConfig(Guid id, string configJson, Guid userId, string originClientId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier les réglages du système de cette campagne.", 403);
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            var config = _systems.Get(campaign.GameSystemKey).NormalizeConfig(configJson);
            await _campaignRepository.UpdateGameSystemConfigAsync(id, config);
            await _realtime.BroadcastGameSystemConfigChanged(id.ToString(), config, originClientId);
            return config;
        }
    }
}
